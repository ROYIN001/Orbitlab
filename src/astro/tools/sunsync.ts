/**
 * The sun-synchronous and repeat-ground-track solver (OE-9 step 1, E-8 of S20-phase3 section 3A;
 * docs/development/plan/S20-3B-OE9.md, section 8): the node's averaged rate of an orbit given by its mean elements,
 * the inclination at which that rate keeps the Sun's, and the orbit whose ground track repeats after N revolutions
 * in D days, sun-synchronous or at a given inclination. Metres, seconds, radians; the epoch a two-part UTC date.
 * Nothing in the app calls it yet (step 2 moves the callers of today's solver); nothing here knows about a page.
 *
 * - The model. The zonal field to J20 (EGM2008, the propagator's field without its tesserals), J2 to the second
 *   order. The closed rates are the propagator's own: J2's first-order `secularRates`, the second-order
 *   `j2SecondRates` (Brouwer 1959, the rates of the mean elements `oscFromMean` takes) and the zonals' averaged
 *   `zonalRates`, the last two imported from their files and not through the propagator's index. The rate of the
 *   mean argument of latitude, which the propagator does not carry, is J2's first order alone (`latitudeRate`): it
 *   is the first guess of the nodal period, and the finish on two short Cowell runs supplies what the closed rates
 *   cannot (the conversion between mean and osculating elements is of the first order, so an axis is good to tens
 *   of metres only through the state it makes). An answer of `repeatOrbit` is the state it flies, read by its
 *   upward crossings of the equator; its axis is the mean axis of `oscFromMean`, not a bound in itself (S4, S7).
 * - The constants. GM, the radius and J2 are the field's (`EGM2008_20`: GM 3.986004415e14 m^3/s^2, R 6,378,136.3 m,
 *   J2 = -sqrt(5) C(2,0) normalized), in every rate and in the first guess, never those of src/physics/constants.ts
 *   (section 6, item 4). The Earth turns at `EARTH_ROTATION_RATE` (src/astro/base/frames.ts). The Sun's rate is the
 *   app's, 2 pi in 365.2422 days, against the equinox of date (src/physics/orbital.ts); `PRECESSION_RATE` is the
 *   general precession in longitude of IAU 2006, 5028.796195 arc seconds a Julian century. A node read against an
 *   equinox held still keeps the Sun's rate of date when its rate plus `PRECESSION_RATE` equals `SUN_RATE`
 *   (section 6, item 5; near 98 deg the node of date and the held node part by 38.9 to 39.0 millionths of the Sun's
 *   rate, the precession 38.80): this is what S2 and S5 judge on the equator of date.
 * - `frozenEccentricity`: the eccentricity vector's averaged rate set to zero along the perigee at 90 deg, by the
 *   secant method from 0 and 1e-3, at most 30 iterates, ending when two are within 1e-12; null at 0.01 or more,
 *   which is where the critical inclination leaves no small frozen orbit (S8, 14 in 1 at 63.43 deg).
 * - `sunSyncInclination`: 100 halvings of [90 deg, 179 deg] on the closed rate, so the closed model keeps the Sun's
 *   rate to rounding; e from 0 to below 0.05 and a perigee above 6,528,137 m (6,378,137 m + 150 km) (S2, S8).
 * - `repeatOrbit`: (1) the arguments; (2) the closed stage, Newton's method on the axis with a central difference of
 *   1 m, at most 50 steps, ending below 1e-4 m, the inclination and the frozen shape taken again at each step, and
 *   e and argp then held; (3) the finish, runs of one day ('frozen') or of the cycle ('circular') in the zonal field,
 *   states every 60 s on the true equator of the epoch held, the upward crossings by 60 halvings on the cubic
 *   Hermite of z, the nodal period and the held node's rate by least squares over the crossings, and a step in a
 *   (and i, sun-synchronous) by the Jacobian of the closed pair (forward differences of 1 m and 1e-6 rad), ending
 *   when the step is below 0.01 m and 1e-9 rad; at most six runs (S4, S5, S7). The limits of size are today's: an
 *   axis above 6,378,137 m + 150 km and below 6,378,137 m + 5,000 km, after each stage (S8).
 * - The 20 x 20 field is not this engine's: an axis found here misses there by 2.8 and 1.7 km a cycle on 233 in 16
 *   and 143 in 10 (section 8, "What the 20 x 20 field does to an answer").
 * - Nothing throws (a run of the propagator that throws gives null), nothing is kept between calls, and no argument
 *   is changed.
 */
import { EGM2008_20 } from '../base/egm2008-20';
import { WGS84_A } from '../base/geodesy';
import { EARTH_ROTATION_RATE, type State } from '../base/frames';
import type { Jd2 } from '../base/time';
import {
  type EopAt, gcrfToTemeState, propagateCowell, secularRates, temeToGcrfState,
} from '../propagate/core';
import type { Elements } from '../propagate/elements';
import { j2SecondRates } from '../propagate/j2-second';
import { J2_FIELD, oscFromMean } from '../propagate/short-period';
import { zonalRates } from '../propagate/zonal-rates';

const GM = EGM2008_20.gm;
const RF = EGM2008_20.radius;
const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;
const DAY = 86400;

/** 2π in 365.2422 days, rad/s: the mean Sun's rate against the equinox of date (the app's, src/physics/orbital.ts). */
export const SUN_RATE = TAU / (365.2422 * DAY);
/** The general precession in longitude, 5028.796195″ per Julian century (IAU 2006), rad/s. */
export const PRECESSION_RATE = (5028.796195 / 3600) * DEG / (36525 * DAY);

/** The limits of size of an answer's axis, today's: 150 km and 5,000 km above 6,378,137 m (`WGS84_A`). */
const A_MIN = WGS84_A + 150e3;
const A_MAX = WGS84_A + 5000e3;
/** `sunSyncInclination`'s perigee test: a (1 − e) above this, m. */
const PERIGEE_MIN = WGS84_A + 150e3;

export type RateModel = 'first' | 'second' | 'zonals';
/** Mean elements as `oscFromMean` takes them, on the true equator: m, rad. */
export interface MeanOrbit { a: number; e: number; i: number; argp: number }

const elementsOf = (o: MeanOrbit): Elements => ({ a: o.a, e: o.e, i: o.i, raan: 0, argp: o.argp, M: 0 });
const finite = (...xs: number[]) => xs.every(Number.isFinite);

/** The node's averaged rate, rad/s, against an equinox held still. */
export function nodeRate(o: MeanOrbit, model: RateModel = 'zonals'): number {
  const first = secularRates(o.a, o.e, o.i).node;
  if (model === 'first') return first;
  const el = elementsOf(o);
  const second = first + j2SecondRates(el).node;
  if (model === 'second') return second;
  return second + zonalRates(el).sNode / Math.sin(o.i);
}

/** The rate of the mean argument of latitude at J2's first order, rad/s: the first guess of the nodal period. */
export function latitudeRate(o: MeanOrbit): number {
  const n = Math.sqrt(GM / o.a ** 3), p = o.a * (1 - o.e * o.e);
  const k = 0.75 * J2_FIELD * (RF / p) ** 2 * n;
  const s2 = Math.sin(o.i) ** 2;
  return n + k * (Math.sqrt(1 - o.e * o.e) * (2 - 3 * s2) + (4 - 5 * s2));
}

/**
 * The eccentricity at which the eccentricity vector's averaged rate is zero, the perigee at 90° or 270°; null where
 * there is none below 0.01. With ey the component along the perigee at 90° (the elements e = ey, argp = π/2 as they
 * are, ey may be below 0): g(ey) = −(perigee + turn − cos i · sNode / sin i) ey + fx (J2's second order) + fx (the
 * zonals'), the third term in the bracket being the node's share of the perigee's turn that `zonalRates` leaves out.
 */
export function frozenEccentricity(a: number, i: number): { e: number; argp: number } | null {
  if (!finite(a, i)) return null;
  const g = (ey: number): number => {
    const el: Elements = { a, e: ey, i, raan: 0, argp: Math.PI / 2, M: 0 };
    const second = j2SecondRates(el), zonal = zonalRates(el);
    return -(secularRates(a, ey, i).perigee + second.turn - Math.cos(i) * zonal.sNode / Math.sin(i)) * ey + second.fx + zonal.fx;
  };
  let x0 = 0, x1 = 1e-3, g0 = g(x0), g1 = g(x1);
  let ended = false;
  for (let k = 0; k < 30; k++) {
    const x2 = x1 - g1 * (x1 - x0) / (g1 - g0);
    if (!Number.isFinite(x2)) return null;
    x0 = x1; g0 = g1; x1 = x2;
    if (Math.abs(x1 - x0) <= 1e-12) { ended = true; break; }
    g1 = g(x1);
  }
  if (!ended || !Number.isFinite(x1) || Math.abs(x1) >= 0.01) return null;
  return x1 >= 0 ? { e: x1, argp: Math.PI / 2 } : { e: -x1, argp: 3 * Math.PI / 2 };
}

/** The inclination whose node keeps the Sun's rate against the equinox of date, closed form; null where none. */
export function sunSyncInclination(a: number, e = 0, argp = Math.PI / 2): { i: number; model: 'zonals' } | null {
  if (!finite(a, e, argp) || e < 0 || e >= 0.05 || !(a * (1 - e) > PERIGEE_MIN)) return null;
  const f = (i: number) => nodeRate({ a, e, i, argp }) + PRECESSION_RATE - SUN_RATE;
  let lo = 90 * DEG, hi = 179 * DEG;
  if (!(f(hi) > 0)) return null;
  for (let k = 0; k < 100; k++) {
    const m = (lo + hi) / 2;
    if (f(m) < 0) lo = m; else hi = m;
  }
  const i = (lo + hi) / 2;
  return Number.isFinite(i) ? { i, model: 'zonals' } : null;
}

export type RepeatTarget = { sso: true } | { sso: false; i: number };
export interface RepeatOptions {
  /** default 'frozen': the frozen eccentricity of `frozenEccentricity`; 'circular': e 0, argp 0. */
  shape?: 'frozen' | 'circular';
  /** default 2025-01-01T00:00 UTC, { a: 2460676.5, b: 0 } */
  epoch?: Jd2;
  /** default () => ({ dut1: 0, xp: 0, yp: 0 }) */
  eop?: EopAt;
}
export interface RepeatAnswer {
  /** The mean elements of the answer, `oscFromMean`'s: the state it flies is oscFromMean({ a, e, i, raan: 0, argp, M: 0 }) on the true equator of `epoch`. */
  a: number; e: number; i: number; argp: number;
  /** From the last run: the nodal period (s), the node's rate against the equinox of date (rad/s), and the repeat condition's miss as a distance at the equator (m). */
  nodalPeriod: number; nodeRate: number; miss: number;
  /** The length of each run (s) and the number of runs. */
  span: number; runs: number;
  model: 'zonals-cowell';
}

const DEFAULT_EPOCH: Jd2 = { a: 2460676.5, b: 0 };
const ZERO_EOP: EopAt = () => ({ dut1: 0, xp: 0, yp: 0 });
/** The closed stage's limit of steps, its end (m) and its difference (m). */
const CLOSED_STEPS = 50, CLOSED_END = 1e-4, CLOSED_DIFF = 1;
/** The finish's limit of runs, its ends (m, rad), its differences (m, rad), its sampling (s) and its halvings. */
const RUNS = 6, END_A = 0.01, END_I = 1e-9, DIFF_A = 1, DIFF_I = 1e-6, SAMPLE = 60, HALVINGS = 60;

/** The cubic Hermite on [0, h] at the fraction u, from the values p0, p1 and the rates d0, d1 at its ends. */
const hermite = (u: number, h: number, p0: number, p1: number, d0: number, d1: number) =>
  (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * h * d0 + (-2 * u ** 3 + 3 * u ** 2) * p1 + (u ** 3 - u ** 2) * h * d1;

/** The least-squares slope of ys against xs. */
function slope(xs: number[], ys: number[]): number {
  const n = xs.length;
  let mx = 0, my = 0;
  for (let k = 0; k < n; k++) { mx += xs[k]; my += ys[k]; }
  mx /= n; my /= n;
  let sxy = 0, sxx = 0;
  for (let k = 0; k < n; k++) { sxy += (xs[k] - mx) * (ys[k] - my); sxx += (xs[k] - mx) ** 2; }
  return sxy / sxx;
}

/**
 * One run of the finish: the state of the mean elements flown `span` seconds in the zonal field, its upward
 * crossings of the true equator of `epoch` held. The nodal period P (s) and the held node's rate (rad/s), or null
 * where there are fewer than 3 crossings or the run gives fewer states than asked.
 */
function finishRun(o: MeanOrbit, span: number, epoch: Jd2, eop: EopAt): { P: number; node: number } | null {
  const s = oscFromMean(elementsOf(o));
  const teme: State = { r: { x: s.r[0], y: s.r[1], z: s.r[2] }, v: { x: s.v[0], y: s.v[1], z: s.v[2] } };
  const g = temeToGcrfState(teme, epoch, eop);
  const n = Math.ceil(span / SAMPLE);
  const times = Array.from({ length: n + 1 }, (_, k) => SAMPLE * k);
  const run = propagateCowell(g.r, g.v, epoch, {
    forces: { field: { degree: 20, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
    body: { mass: 1000, srpArea: 1, cr: 1.5, dragArea: 1, cd: 2.2 }, eop, times,
  });
  if (run.states.length !== times.length) return null;
  const held = run.states.map((x) => gcrfToTemeState(x, epoch, eop));
  const tc: number[] = [], ra: number[] = [], index: number[] = [];
  for (let k = 0; k + 1 < held.length; k++) {
    const p = held[k], q = held[k + 1];
    if (!(p.r.z < 0 && q.r.z >= 0)) continue;
    let lo = 0, hi = 1;
    for (let h = 0; h < HALVINGS; h++) {
      const m = (lo + hi) / 2;
      if (hermite(m, SAMPLE, p.r.z, q.r.z, p.v.z, q.v.z) < 0) lo = m; else hi = m;
    }
    const u = (lo + hi) / 2;
    let r = Math.atan2(hermite(u, SAMPLE, p.r.y, q.r.y, p.v.y, q.v.y), hermite(u, SAMPLE, p.r.x, q.r.x, p.v.x, q.v.x));
    if (ra.length) {
      const last = ra[ra.length - 1];
      r = last + ((((r - last + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    }
    index.push(tc.length); tc.push(times[k] + SAMPLE * u); ra.push(r);
  }
  if (tc.length < 3) return null;
  const P = slope(index, tc), node = slope(tc, ra);
  return finite(P, node) ? { P, node } : null;
}

/** The orbit whose track repeats after `revs` revolutions in `days` days; null where none (below). */
export function repeatOrbit(revs: number, days: number, target: RepeatTarget, options: RepeatOptions = {}): RepeatAnswer | null {
  try {
    return solve(revs, days, target, options);
  } catch {
    return null;
  }
}

function solve(revs: number, days: number, target: RepeatTarget, options: RepeatOptions): RepeatAnswer | null {
  // 1. The arguments.
  if (!Number.isInteger(revs) || revs < 1 || !Number.isInteger(days) || days < 1) return null;
  const shape = options.shape ?? 'frozen';
  if (shape !== 'frozen' && shape !== 'circular') return null;
  const sso = target.sso === true;
  if (!sso) {
    const ti = (target as { i: number }).i;
    if (!Number.isFinite(ti) || ti < 1 * DEG || ti > 179 * DEG) return null;
  }
  const epoch = options.epoch ?? DEFAULT_EPOCH;
  const eop = options.eop ?? ZERO_EOP;

  // 2. The closed stage.
  const T = DAY * days / revs;
  let a = Math.cbrt(GM * (T / TAU) ** 2);
  let e = 0, argp = 0;
  let i = sso ? NaN : (target as { i: number }).i;
  const F = (x: number, y: number) =>
    revs * TAU / latitudeRate({ a: x, e, i: y, argp }) * (EARTH_ROTATION_RATE - nodeRate({ a: x, e, i: y, argp })) - TAU * days;
  let ended = false;
  for (let k = 0; k < CLOSED_STEPS; k++) {
    if (sso) {
      const s = sunSyncInclination(a, e, argp);
      if (!s) return null;
      i = s.i;
    }
    if (shape === 'frozen') {
      const f = frozenEccentricity(a, i);
      if (!f) return null;
      e = f.e; argp = f.argp;
    }
    const step = F(a, i) / ((F(a + CLOSED_DIFF, i) - F(a - CLOSED_DIFF, i)) / (2 * CLOSED_DIFF));
    a -= step;
    if (!Number.isFinite(a)) return null;
    if (Math.abs(step) < CLOSED_END) { ended = true; break; }
  }
  if (!ended || !(a > A_MIN && a < A_MAX)) return null;

  // 3. The finish.
  const span = shape === 'frozen' ? DAY : DAY * days;
  const G = (x: number, y: number) => nodeRate({ a: x, e, i: y, argp }) + PRECESSION_RATE - SUN_RATE;
  for (let runs = 1; runs <= RUNS; runs++) {
    const r = finishRun({ a, e, i, argp }, span, epoch, eop);
    if (!r) return null;
    const r1 = revs * r.P * (EARTH_ROTATION_RATE - r.node) - TAU * days;
    const F0 = F(a, i), Fa = (F(a + DIFF_A, i) - F0) / DIFF_A;
    let da: number, di: number;
    if (sso) {
      const r2 = r.node + PRECESSION_RATE - SUN_RATE;
      const G0 = G(a, i), Ga = (G(a + DIFF_A, i) - G0) / DIFF_A;
      const Fi = (F(a, i + DIFF_I) - F0) / DIFF_I, Gi = (G(a, i + DIFF_I) - G0) / DIFF_I;
      const det = Fa * Gi - Fi * Ga;
      da = (-r1 * Gi + r2 * Fi) / det;
      di = (-r2 * Fa + r1 * Ga) / det;
    } else {
      da = -r1 / Fa;
      di = 0;
    }
    if (!finite(da, di)) return null;
    a += da; i += di;
    if (Math.abs(da) < END_A && Math.abs(di) < END_I) {
      if (!(a > A_MIN && a < A_MAX)) return null;
      return {
        a, e, i, argp,
        nodalPeriod: r.P, nodeRate: r.node + PRECESSION_RATE, miss: RF * r1,
        span, runs, model: 'zonals-cowell',
      };
    }
  }
  return null;
}
