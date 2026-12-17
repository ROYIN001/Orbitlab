/**
 * The observation models, with the signal's time of flight (OE-8 Task 2, E-7; docs/development/plan/S20-3B-OE8.md,
 * section 7): what a site on the ground measures of a satellite at one instant of reception (azimuth and elevation,
 * range, or range rate, one-way or two-way) and the partial derivatives of each value to the satellite's position and
 * velocity at that instant. Plain arithmetic on vectors in one inertial frame: the caller hands the satellite's state,
 * the site's position, velocity, acceleration and local axes at the instant, all in that frame, and the field the
 * satellite is shifted in. Nothing here knows about a propagator, a time scale, the Earth's orientation, an
 * atmosphere or a page.
 *
 * - c = 299,792,458 m/s. r, v are the satellite's state and R, V, A the site's, at the instant of reception.
 * - g(r) is the central term and J2 exactly as src/astro/tools/typed.ts codes it:
 *     g = -gm r / |r|^3 - k (x (1 - zeta), y (1 - zeta), z (3 - zeta)), k = (3/2) j2 gm radius^2 / |r|^5,
 *     zeta = 5 z^2 / |r|^2, with z along the frame's z axis.
 * - The satellite at emission, tau seconds before reception, by Taylor's second order with g held at r:
 *     r_e(tau) = r - v tau + (1/2) g tau^2,  v_e(tau) = v - g tau.
 * - The down leg. tau_d is the fixed point of tau = |r_e(tau) - R| / c, iterated from 0: at most ten iterates after
 *   0, stopping as soon as one equals the one before; tau_d is the last formed. d = r_e(tau_d) - R, formed again;
 *   `delay` is tau_d.
 * - Angles (one-way only): E, N, U = d . east, north, up, H = sqrt(E^2 + N^2); azimuth atan2(E, N) in [0, 2 pi)
 *   (2 pi added below 0, 2 pi itself 0, -0 returned as 0), elevation atan2(U, H).
 * - One-way: range |d|; range rate u . (v_e - V), u = d / |d|, v_e at tau_d.
 * - The up leg (two-way). The site at transmission, D = tau_d + tau_u before reception: R_t = R - V D + (1/2) A D^2,
 *   V_t = V - A D. tau_u is the fixed point of tau_u = |r_e(tau_d) - R_t| / c, iterated as the down leg's;
 *   d_u = r_e(tau_d) - R_t, formed again. Two-way range (|d| + |d_u|) / 2, a one-way distance; two-way range rate the
 *   mean of u . (v_e - V) and u_u . (v_e - V_t).
 * - The partials are the derivatives of those lines with tau_d and tau_u moving with the state, and with g's gradient
 *   the central term's alone (J2's left out): G dr = -(gm / |r|^3)(dr - 3 r^ (r^ . dr)),
 *     dr_e = dr - tau dv + (1/2) tau^2 G dr - v_e dtau,  dv_e = dv - tau G dr - g dtau,
 *     dtau_d = u . (dr - tau_d dv + (1/2) tau_d^2 G dr) / (c + u . v_e),  dd = dr_e (R is fixed),
 *     dtau_u = (u_u . dd + (u_u . V_t) dtau_d) / (c - u_u . V_t),  dd_u = dd + V_t (dtau_d + dtau_u),
 *     dV_t = -A (dtau_d + dtau_u).
 *   They are formed a column at a time, one column for each of the six numbers of the state.
 * - Arithmetic. d is formed as (r - R) - v tau + (1/2) g tau^2 and d_u as d + V D - (1/2) A D^2, which are r_e - R
 *   and r_e - R_t with the large cancellation of r - R made first. A rate's derivative along u is taken out of the
 *   relative velocity before it meets du (du . w = dd . (w - u (u . w)) / |d|).
 * - Refused, with NaN in every number of `value` (two for the angles, one otherwise), `partials` (twelve or six) and
 *   `delay`: a number that is not finite in `sat`, `site` or `field`; `gm` not above 0; `twoWay` with the angles; d or
 *   d_u of length 0; c + u . v_e or c - u_u . V_t not above 0; and a result with a number that is not finite (among
 *   them the azimuth's partials where E = N = 0, the satellite straight overhead). A satellite below the horizon is
 *   not refused: its elevation is negative.
 * - Nothing throws, nothing is kept between calls, an input is never changed, and each call returns fresh arrays.
 *   Plain `Math`, as typed.ts.
 */
import type { State } from '../base/frames';
import type { V3 } from '../base/geodesy';

export type ObservationKind = 'azimuth-elevation' | 'range' | 'range-rate';

/** The site at the instant of reception, in the satellite's frame: position, velocity and acceleration (the Earth's
 *  rotation carries it), and the unit vectors of its east, north and up. */
export interface ObservingSite { r: V3; v: V3; a: V3; east: V3; north: V3; up: V3 }

/** The field the satellite is shifted in over the time of flight: as `typedFirst`'s (`src/astro/tools/typed.ts`). */
export interface ObservationField { gm: number; j2: number; radius: number }

export interface Observed {
  /** [azimuth, elevation] in radians, or [range] in metres, or [range rate] in m/s. */
  value: number[];
  /** d(value[i]) / d(sat.r.x, sat.r.y, sat.r.z, sat.v.x, sat.v.y, sat.v.z), row-major: value.length rows of six. */
  partials: number[];
  /** The time of flight of the down leg, seconds. */
  delay: number;
}

/** The speed of light, m/s. */
const C = 299792458;
/** The most iterates of a fixed point after its start at 0. */
const ITERATES = 10;
const TWO_PI = 2 * Math.PI;

type Vec = [number, number, number];
const vec = (p: V3): Vec => [p.x, p.y, p.z];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);

const refused = (rows: number): Observed => ({
  value: new Array<number>(rows).fill(NaN), partials: new Array<number>(6 * rows).fill(NaN), delay: NaN,
});

/** The fixed point of t = length(t) / c from t = 0: at most ten iterates, stopping when one equals the one before. */
function fixedPoint(length: (t: number) => number): number {
  let t = 0;
  for (let k = 0; k < ITERATES; k++) {
    const next = length(t) / C;
    if (next === t) break;
    t = next;
  }
  return t;
}

/** What the site measures at the instant `sat` is given for (the instant of reception). */
export function observe(kind: ObservationKind, twoWay: boolean, sat: State, site: ObservingSite, field: ObservationField): Observed {
  const angles = kind === 'azimuth-elevation';
  const rows = angles ? 2 : 1;
  if (angles && twoWay) return refused(rows);
  const { gm, j2, radius } = field;
  const r = vec(sat.r), v = vec(sat.v);
  const R = vec(site.r), V = vec(site.v), A = vec(site.a);
  const east = vec(site.east), north = vec(site.north), up = vec(site.up);
  const numbers = [...r, ...v, ...R, ...V, ...A, ...east, ...north, ...up, gm, j2, radius];
  if (!numbers.every(Number.isFinite) || !(gm > 0)) return refused(rows);

  // The central term and J2 at r, as typed.ts; G's factor is the central term's alone.
  const rn = Math.hypot(r[0], r[1], r[2]);
  const central = -gm / rn ** 3, k = 1.5 * j2 * gm * radius * radius / rn ** 5, zeta = 5 * r[2] * r[2] / (rn * rn);
  const g: Vec = [central * r[0] - k * r[0] * (1 - zeta), central * r[1] - k * r[1] * (1 - zeta), central * r[2] - k * r[2] * (3 - zeta)];
  const mu3 = gm / rn ** 3;
  const rhat: Vec = [r[0] / rn, r[1] / rn, r[2] / rn];

  // The down leg: d(t) = r_e(t) - R.
  const rel: Vec = [r[0] - R[0], r[1] - R[1], r[2] - R[2]];
  const down = (t: number): Vec => [0, 1, 2].map((i) => rel[i] - v[i] * t + 0.5 * g[i] * t * t) as Vec;
  const tauD = fixedPoint((t) => norm(down(t)));
  const d = down(tauD);
  const L = norm(d);
  if (L === 0) return refused(rows);
  const u: Vec = [d[0] / L, d[1] / L, d[2] / L];
  const ve: Vec = [v[0] - g[0] * tauD, v[1] - g[1] * tauD, v[2] - g[2] * tauD];
  const denD = C + dot(u, ve);
  if (!(denD > 0)) return refused(rows);
  const w: Vec = [ve[0] - V[0], ve[1] - V[1], ve[2] - V[2]];
  const uw = dot(u, w);
  const wPerp: Vec = [w[0] - u[0] * uw, w[1] - u[1] * uw, w[2] - u[2] * uw];

  // The up leg: d_u(t) = r_e(tau_d) - R_t(tau_d + t) = d + V D - (1/2) A D^2.
  let tauU = NaN, Lu = NaN, uu: Vec = [NaN, NaN, NaN], Vt: Vec = [NaN, NaN, NaN], denU = NaN, uwU = NaN;
  let wPerpU: Vec = [NaN, NaN, NaN];
  if (twoWay) {
    const upLeg = (t: number): Vec => {
      const D = tauD + t;
      return [0, 1, 2].map((i) => d[i] + V[i] * D - 0.5 * A[i] * D * D) as Vec;
    };
    tauU = fixedPoint((t) => norm(upLeg(t)));
    const du = upLeg(tauU);
    Lu = norm(du);
    if (Lu === 0) return refused(rows);
    uu = [du[0] / Lu, du[1] / Lu, du[2] / Lu];
    const D = tauD + tauU;
    Vt = [V[0] - A[0] * D, V[1] - A[1] * D, V[2] - A[2] * D];
    denU = C - dot(uu, Vt);
    if (!(denU > 0)) return refused(rows);
    const wu: Vec = [ve[0] - Vt[0], ve[1] - Vt[1], ve[2] - Vt[2]];
    uwU = dot(uu, wu);
    wPerpU = [wu[0] - uu[0] * uwU, wu[1] - uu[1] * uwU, wu[2] - uu[2] * uwU];
  }

  // The values.
  const E = dot(d, east), N = dot(d, north), U = dot(d, up), H = Math.hypot(E, N);
  let value: number[];
  if (angles) {
    let az = Math.atan2(E, N);
    if (az < 0) az += TWO_PI;
    if (az === TWO_PI) az = 0;
    if (az === 0) az = 0; // -0 is returned as 0
    value = [az, Math.atan2(U, H)];
  } else if (kind === 'range') {
    value = [twoWay ? (L + Lu) / 2 : L];
  } else {
    value = [twoWay ? (uw + uwU) / 2 : uw];
  }

  // The partials, a column at a time.
  const partials = new Array<number>(6 * rows);
  const uuVt = twoWay ? dot(uu, Vt) : NaN;
  for (let j = 0; j < 6; j++) {
    const dr: Vec = [0, 0, 0], dv: Vec = [0, 0, 0];
    if (j < 3) dr[j] = 1; else dv[j - 3] = 1;
    const rdr = dot(rhat, dr);
    const Gdr: Vec = [0, 1, 2].map((i) => -mu3 * (dr[i] - 3 * rhat[i] * rdr)) as Vec;
    const moved: Vec = [0, 1, 2].map((i) => dr[i] - tauD * dv[i] + 0.5 * tauD * tauD * Gdr[i]) as Vec;
    const dTauD = dot(u, moved) / denD;
    const dd: Vec = [0, 1, 2].map((i) => moved[i] - ve[i] * dTauD) as Vec;
    const dve: Vec = [0, 1, 2].map((i) => dv[i] - tauD * Gdr[i] - g[i] * dTauD) as Vec;

    if (angles) {
      const dE = dot(dd, east), dN = dot(dd, north), dU = dot(dd, up);
      const dH = (E * dE + N * dN) / H;
      partials[j] = (N * dE - E * dN) / (H * H);
      partials[6 + j] = (H * dU - U * dH) / (H * H + U * U);
      continue;
    }
    const dL = dot(u, dd);
    const dRate = dot(dd, wPerp) / L + dot(u, dve);
    if (!twoWay) {
      partials[j] = kind === 'range' ? dL : dRate;
      continue;
    }
    const dTauU = (dot(uu, dd) + uuVt * dTauD) / denU;
    const dD = dTauD + dTauU;
    const ddu: Vec = [0, 1, 2].map((i) => dd[i] + Vt[i] * dD) as Vec;
    if (kind === 'range') {
      partials[j] = (dL + dot(uu, ddu)) / 2;
    } else {
      // d(v_e - V_t) = dv_e + A dD
      const dwu: Vec = [0, 1, 2].map((i) => dve[i] + A[i] * dD) as Vec;
      partials[j] = (dRate + dot(ddu, wPerpU) / Lu + dot(uu, dwu)) / 2;
    }
  }

  const delay = tauD;
  if (!value.every(Number.isFinite) || !partials.every(Number.isFinite) || !Number.isFinite(delay)) return refused(rows);
  return { value, partials, delay };
}
