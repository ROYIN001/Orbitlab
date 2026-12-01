/**
 * The part of the force model that depends on time only (docs/development/plan/S20-WO.md, section 7, "The
 * interpolated environment"): the turn from GCRF to the Earth-fixed frame (ITRF), and the Sun's and the Moon's
 * geocentric GCRF positions. Two ways to have it at a time t, SI seconds after the epoch:
 *
 * - **exact**: the base's frames (`framesAt`) with the Earth orientation of the instant, and the base's Sun and
 *   Moon at its TT, at every call;
 * - **interpolated** (the default of the core): nodes at the epoch plus whole multiples of 3,600 SI seconds,
 *   made as the integration reaches them, only the two around the time asked kept. Between them the
 *   bias-precession-nutation matrix (taken as Rz(−θ) · `gcrfToPef`) and the pole matrix are linear element by
 *   element, the sidereal angle θ linear after unwrapping, and the turn rebuilt as pole · Rz(θ) · that; the Sun
 *   and the Moon are cubic Hermite on their positions and velocities at the two nodes.
 *
 * An instant's UTC is formed from the epoch through TAI (`utcToTai`, `taiToUtc`), so that the seconds counted
 * are SI seconds across a leap second too, and the series' velocities (m per second of TT) suit the Hermite as
 * they are. Metres, seconds, radians; dates in two parts.
 */
import { framesAt, matMul, matT, matVec, type Mat3, type State } from '../base/frames';
import type { V3 } from '../base/geodesy';
import { type Jd2, taiToUtc, utcToTai, utcToTt } from '../base/time';
import { moonState, sunState } from '../base/sun-moon';
import type { EopAt } from './core';

/** The time-only quantities at one instant. `sun` and `moon` are null where they were not asked for. */
export interface Environment {
  /** UTC of the instant */
  utc: Jd2;
  /** GCRF → ITRF, and its transpose */
  M: Mat3;
  MT: Mat3;
  /** geocentric, GCRF, m */
  sun: V3 | null;
  moon: V3 | null;
}
export type EnvironmentAt = (t: number) => Environment;
export interface EnvironmentNeeds { sun: boolean; moon: boolean }

/** The spacing of the interpolation's nodes, SI seconds. */
export const NODE_SPACING = 3600;
const DAY = 86400;

/** UTC t SI seconds after the epoch whose TAI is `tai0`. */
export const utcAfter = (tai0: Jd2, t: number): Jd2 => taiToUtc({ a: tai0.a, b: tai0.b + t / DAY });

/** R3(θ) as ERFA's `rz` turns the identity: rows (c, s, 0), (−s, c, 0), (0, 0, 1). */
const rz = (a: number): Mat3 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, s, 0, -s, c, 0, 0, 0, 1];
};

/** The environment with the base's frames, Sun and Moon at every call; the last instant asked is kept. */
export function exactEnvironment(epoch: Jd2, eop: EopAt, need: EnvironmentNeeds): EnvironmentAt {
  const tai0 = utcToTai(epoch);
  let lastT = NaN, last: Environment | null = null;
  return (t) => {
    if (t === lastT && last) return last;
    const utc = utcAfter(tai0, t);
    const M = framesAt(utc, eop(utc)).gcrfToItrf;
    const tt = utcToTt(utc);
    last = { utc, M, MT: matT(M), sun: need.sun ? sunState(tt).r : null, moon: need.moon ? moonState(tt).r : null };
    lastT = t;
    return last;
  };
}

interface Node { npb: Mat3; pole: Mat3; gst: number; sun: State | null; moon: State | null }

/** The cubic Hermite between two states over an interval of H seconds, at u in [0, 1]. */
function hermite(p: State, q: State, u: number, H: number): V3 {
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  return {
    x: h00 * p.r.x + h10 * H * p.v.x + h01 * q.r.x + h11 * H * q.v.x,
    y: h00 * p.r.y + h10 * H * p.v.y + h01 * q.r.y + h11 * H * q.v.y,
    z: h00 * p.r.z + h10 * H * p.v.z + h01 * q.r.z + h11 * H * q.v.z,
  };
}
const lin9 = (a: Mat3, b: Mat3, u: number): Mat3 => a.map((x, i) => x + u * (b[i] - x));

/** The environment interpolated between hourly nodes (above); the last instant asked is kept. */
export function interpolatedEnvironment(epoch: Jd2, eop: EopAt, need: EnvironmentNeeds): EnvironmentAt {
  const tai0 = utcToTai(epoch);
  const H = NODE_SPACING;
  const make = (k: number): Node => {
    const utc = utcAfter(tai0, k * H);
    const f = framesAt(utc, eop(utc));
    const tt = utcToTt(utc);
    return {
      npb: matMul(rz(-f.gst), f.gcrfToPef), pole: f.pole, gst: f.gst,
      sun: need.sun ? sunState(tt) : null, moon: need.moon ? moonState(tt) : null,
    };
  };
  // the two nodes kept
  let ia = -1, na: Node | null = null, ib = -1, nb: Node | null = null;
  const node = (k: number): Node => (k === ia && na ? na : k === ib && nb ? nb : make(k));
  let lastT = NaN, last: Environment | null = null;
  return (t) => {
    if (t === lastT && last) return last;
    // the interval (kH, (k + 1)H] holds t; t = 0 is in the first
    const k = t > 0 ? Math.ceil(t / H) - 1 : 0;
    const p = node(k), q = node(k + 1);
    ia = k; na = p; ib = k + 1; nb = q;
    const u = (t - k * H) / H;
    let g1 = q.gst;
    while (g1 < p.gst) g1 += 2 * Math.PI;   // unwrap the sidereal angle
    const npb = lin9(p.npb, q.npb, u), pole = lin9(p.pole, q.pole, u);
    const M = matMul(pole, matMul(rz(p.gst + u * (g1 - p.gst)), npb));
    last = {
      utc: utcAfter(tai0, t), M, MT: matT(M),
      sun: p.sun && q.sun ? hermite(p.sun, q.sun, u, H) : null,
      moon: p.moon && q.moon ? hermite(p.moon, q.moon, u, H) : null,
    };
    lastT = t;
    return last;
  };
}

/** A GCRF vector in ITRF at an instant. */
export const toEarthFixed = (env: Environment, r: V3): V3 => matVec(env.M, r);
