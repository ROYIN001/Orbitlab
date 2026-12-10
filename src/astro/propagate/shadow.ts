/**
 * The Earth's shadow for radiation pressure (docs/development/plan/S20-WO.md, section 7, "The shadow"): the
 * conical shadow of the WGS-84 ellipsoid, umbra and penumbra, as tests/fixtures/astro/trajectories/
 * orekit-ties.json describes Orekit's (`constants.radiation.shadowModel`).
 *
 * From the spacecraft: θ the angle between the directions of the Sun and of the Earth's centre; ρ the angular
 * radius of the Earth's limb, the limb being the ellipsoid's in the plane through the spacecraft, the Sun and
 * the Earth's centre, at the tangent point on the Sun's side; s the Sun's angular radius, asin(sunRadius / the
 * distance to the Sun). The lighting ratio is 0 when θ − ρ + s ≤ 1e-10, 1 when θ − ρ − s ≥ −1e-10, and
 * otherwise 1 less the area of the overlap of two flat discs of radii s and ρ whose centres are θ apart, over
 * π s². The shadow's edges are the zeros of g_penumbra = θ − ρ − s and g_umbra = θ − ρ + s (negative inside).
 *
 * Positions are Earth-fixed (the ellipsoid's own axes), metres; angles in radians.
 */
import { type V3, WGS84_A, WGS84_B } from '../base/geodesy';

const ANGULAR_MARGIN = 1e-10;

const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: V3, b: V3): V3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const mul = (k: number, a: V3): V3 => ({ x: k * a.x, y: k * a.y, z: k * a.z });
const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: V3): number => Math.hypot(a.x, a.y, a.z);

/** The angle between two vectors: acos, or asin of the cross product where the cosine is within 1e-4 of ±1. */
export function angleBetween(a: V3, b: V3): number {
  const nn = norm(a) * norm(b);
  const c = dot(a, b) / nn;
  if (c < -0.9999 || c > 0.9999) {
    const s = norm(cross(a, b)) / nn;
    return c >= 0 ? Math.asin(s) : Math.PI - Math.asin(s);
  }
  return Math.acos(c);
}

/**
 * The point where the line of sight from `o` touches the ellipsoid of semi-axes a, a, b, in the plane through
 * `o`, the centre and `s`, on the side of `s`. The points of contact seen from o lie on the polar plane
 * p · Q o = 1 (Q = diag(1/a², 1/a², 1/b²)); with the plane p · n = 0, n = o × s, that is a line, which meets
 * the ellipsoid at the two points of contact; the one nearer `s` is returned.
 */
export function pointOnLimb(o: V3, s: V3, a: number = WGS84_A, b: number = WGS84_B): V3 {
  const qa = 1 / (a * a), qb = 1 / (b * b);
  const Q = (p: V3): V3 => ({ x: p.x * qa, y: p.y * qa, z: p.z * qb });
  const n0 = cross(o, s);
  const nh = mul(1 / norm(n0), n0);
  const q = Q(o);
  const m = sub(q, mul(dot(q, nh), nh));
  const p0 = mul(1 / dot(m, q), m);
  const d = cross(nh, q);
  const Qd = Q(d);
  const A = dot(d, Qd), B = dot(p0, Qd), C = dot(p0, Q(p0)) - 1;
  const disc = Math.sqrt(Math.max(0, B * B - A * C));
  const p1 = add(p0, mul((-B + disc) / A, d)), p2 = add(p0, mul((-B - disc) / A, d));
  return norm(sub(p1, s)) <= norm(sub(p2, s)) ? p1 : p2;
}

export interface ShadowAngles {
  /** θ: between the directions of the Sun and of the Earth's centre, seen from the spacecraft */
  separation: number;
  /** ρ: the angular radius of the Earth's limb */
  limb: number;
  /** s: the Sun's angular radius */
  sun: number;
}

/** The three angles, from the Earth-fixed positions of the spacecraft and of the Sun (m) and the Sun's radius (m). */
export function shadowAngles(sat: V3, sun: V3, sunRadius: number): ShadowAngles {
  const ps = sub(sat, sun);
  const limbPoint = pointOnLimb(sat, sun);
  return {
    separation: angleBetween(ps, sat),
    limb: angleBetween(sat, sub(sat, limbPoint)),
    sun: Math.asin(sunRadius / norm(ps)),
  };
}

/** The lighting ratio: 0 in the umbra, 1 in full light, between them 1 less the discs' overlap over the Sun's disc. */
export function lightingRatio({ separation: sep, limb: aE, sun: aS }: ShadowAngles): number {
  if (sep - aE + aS <= ANGULAR_MARGIN) return 0;
  if (sep - aE - aS >= -ANGULAR_MARGIN) return 1;
  // the overlap of two discs, radii aS and aE, centres sep apart
  const sep2 = sep * sep, aS2 = aS * aS, aE2 = aE * aE, d = aE2 - aS2;
  const alpha1 = (sep2 - d) / (2 * sep), alpha2 = (sep2 + d) / (2 * sep);
  const almost1 = 1 - 2 ** -53;
  const c1 = Math.min(almost1, Math.max(-almost1, alpha1 / aS));
  const c2 = Math.min(almost1, Math.max(-almost1, alpha2 / aE));
  const P1 = aS2 * Math.acos(c1) - alpha1 * Math.sqrt(Math.max(0, aS2 - alpha1 * alpha1));
  const P2 = aE2 * Math.acos(c2) - alpha2 * Math.sqrt(Math.max(0, aE2 - alpha2 * alpha2));
  return 1 - (P1 + P2) / (Math.PI * aS2);
}

/** The shadow's two edge functions, [g_penumbra, g_umbra] = [θ − ρ − s, θ − ρ + s]; negative inside. */
export function shadowFunctions({ separation, limb, sun }: ShadowAngles): [number, number] {
  return [separation - limb - sun, separation - limb + sun];
}

export type Lighting = 'sun' | 'penumbra' | 'umbra';
/** The lighting a ratio stands for. */
export const lightingOf = (ratio: number): Lighting => (ratio === 0 ? 'umbra' : ratio === 1 ? 'sun' : 'penumbra');
