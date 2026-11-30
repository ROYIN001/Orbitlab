/**
 * The long-term propagator the app calls (roadmap P07): an orbit carried forward for days to decades, until
 * the horizon or until the atmosphere takes the satellite. Moved from src/physics/propagator/propagate.ts (since
 * removed) onto the astro base (docs/development/plan/S20-WO.md, section 7, "The front"). Independent of the
 * ascent: nothing in the flight imports it.
 *
 * The state handed in and the elements handed back are TEME of the epoch; the epoch is a two-part UTC date; the
 * Earth orientation is an optional function of the date and, absent, zero (UT1 = UTC, no polar motion).
 *
 * Two ways to carry the orbit:
 *
 * - **Cowell** (`method: 'cowell'`): the equations of motion themselves, in GCRF, through the core (core.ts):
 *   the Dormand–Prince pair of order 8 at the core's tolerance, 1e-13, unless `tolerance` is given; the field
 *   to degree and order 20, the Sun, the Moon, radiation pressure in the ellipsoid's shadow and NRLMSISE-00's
 *   drag, as the boxes of `ForceModel` ask. Each sample is the state at k · duration / samples, turned back to
 *   TEME of the epoch.
 * - **Mean elements** (`method: 'mean'`): the orbit's mean elements carried in steps of up to five days by their
 *   averaged rates — J2's secular turn of the node and the perigee (`secularRates`, the field's constants),
 *   and drag's loss of energy and eccentricity found by averaging the drag over one revolution (Gauss's
 *   equations, 24 points in eccentric anomaly, 36 for an eccentric orbit, most of them near its perigee). Sun,
 *   Moon and sunlight are left out, and so is `tolerance`. Decades in seconds: the answer to "how long will it
 *   stay up?".
 *
 * Both stop when the perigee is below `REENTRY_ALTITUDE` (Cowell unless `untilDown`, at a sample), where a
 * satellite is lost within a revolution or two; Cowell also stops where the satellite itself is 60 km above
 * the equatorial radius. Heights are a radius less 6,378,137 m.
 */
import { EGM2008_20 } from '../base/egm2008-20';
import { EARTH_ROTATION_RATE, type State } from '../base/frames';
import type { Jd2 } from '../base/time';
import { ECSS_LEVELS, indicesAt, indicesOver, type Activity, type Indices } from './activity';
import { type EopAt, type Forces, gcrfToTemeState, propagateCowell, secularRates, temeToGcrfState } from './core';
import { airDensity, zeroEop } from './density';

/** A vector, m or m/s, as a tuple. */
export type V3 = [number, number, number];

export const REENTRY_ALTITUDE = 120e3;

/** The radius heights are measured from, m: WGS-84's equatorial radius, as the old propagator had it. */
const R_HEIGHT = 6378137;
/** The field's GM, m³/s². */
const GM = EGM2008_20.gm;

/**
 * The mean-element method's longest step, s: five days, over which the drag
 * reads the indices' mean. Where the air is thick the step is far shorter —
 * each loses at most 0.5 % of the height left above the re-entry line — so
 * five-day steps are taken only high up, where the decay is a kilometre a
 * year and a century's run would otherwise take tens of thousands of steps.
 */
const STEP_MAX = 5 * 86400;

export interface ForceModel {
  j2: boolean;
  /** the field beyond J2, to degree and order 20 */
  j3j4: boolean;
  drag: boolean;
  sun: boolean;
  moon: boolean;
  srp: boolean;
  /** the Sun's and the geomagnetic field's activity, for the density (R05) */
  activity: Activity;
}

export const ALL_FORCES: ForceModel = { j2: true, j3j4: true, drag: true, sun: true, moon: true, srp: true, activity: ECSS_LEVELS.moderate };

export interface Spacecraft {
  mass: number;
  /** cross-section, m², for drag and sunlight alike */
  area: number;
  /** drag coefficient */
  cd: number;
  /** radiation-pressure coefficient (1 absorbing, 2 mirror) */
  cr: number;
}

export interface OrbitSample {
  /** seconds since the start */
  t: number;
  /** semi-major axis, m */
  a: number;
  e: number;
  /** rad */
  i: number;
  raan: number;
  argp: number;
  /** m over the equatorial radius */
  perigeeAlt: number;
  apogeeAlt: number;
}

export interface PropagationResult {
  samples: OrbitSample[];
  /** seconds from the start to reentry, or null if it stayed up to the horizon */
  lifetime: number | null;
  /** integration steps taken */
  steps: number;
}

export interface PropagationOptions {
  method: 'cowell' | 'mean';
  /** how long to carry it, s */
  duration: number;
  forces: ForceModel;
  spacecraft: Spacecraft;
  /** points to return, about (default 600) */
  samples?: number;
  /** Cowell: the core's error tolerance (default the core's, 1e-13); the mean method ignores it */
  tolerance?: number;
  /** called now and then with the fraction done; return false to stop */
  onProgress?: (fraction: number) => boolean | void;
  /**
   * Cowell: stop only when the object itself is down to half the re-entry
   * altitude, not when an orbit's perigee is under it (P2.5): an eccentric
   * orbit carries its perigee through the upper air for weeks before it falls.
   */
  untilDown?: boolean;
  /** the Earth orientation at a UTC instant; absent, zero */
  eop?: EopAt;
}

// ─── elements ───────────────────────────────────────────────────────────────

export interface Elements { a: number; e: number; i: number; raan: number; argp: number; M: number }

export function elementsOf(r: V3, v: V3): Elements {
  const mu = GM;
  const rn = Math.hypot(r[0], r[1], r[2]);
  const h: V3 = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]];
  const hn = Math.hypot(h[0], h[1], h[2]);
  const v2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
  const a = 1 / (2 / rn - v2 / mu);
  const rv = r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
  const ev: V3 = [0, 1, 2].map((k) => ((v2 - mu / rn) * r[k] - rv * v[k]) / mu) as V3;
  const e = Math.hypot(ev[0], ev[1], ev[2]);
  const i = Math.acos(Math.max(-1, Math.min(1, h[2] / hn)));
  const nx = -h[1], ny = h[0], nn = Math.hypot(nx, ny);
  const raan = nn > 1e-12 ? Math.atan2(ny, nx) : 0;
  let argp = 0;
  if (nn > 1e-12 && e > 1e-12) {
    argp = Math.acos(Math.max(-1, Math.min(1, (nx * ev[0] + ny * ev[1]) / (nn * e))));
    if (ev[2] < 0) argp = 2 * Math.PI - argp;
  }
  let nu = e > 1e-12 ? Math.acos(Math.max(-1, Math.min(1, (ev[0] * r[0] + ev[1] * r[1] + ev[2] * r[2]) / (e * rn)))) : 0;
  if (rv < 0) nu = 2 * Math.PI - nu;
  const E = 2 * Math.atan2(Math.sqrt(Math.max(0, 1 - e)) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
  return { a, e, i, raan: (raan + 2 * Math.PI) % (2 * Math.PI), argp, M: E - e * Math.sin(E) };
}

/** Position and velocity on an orbit at eccentric anomaly E. */
export function stateAt(el: Elements, E: number): { r: V3; v: V3 } {
  const { a, e, i, raan, argp } = el;
  const mu = GM;
  const cE = Math.cos(E), sE = Math.sin(E), q = Math.sqrt(1 - e * e);
  const xp = a * (cE - e), yp = a * q * sE;
  const rn = a * (1 - e * cE);
  const k = Math.sqrt(mu * a) / rn;
  const vx = -k * sE, vy = k * q * cE;
  const cO = Math.cos(raan), sO = Math.sin(raan), cw = Math.cos(argp), sw = Math.sin(argp), ci = Math.cos(i), si = Math.sin(i);
  const P: V3 = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
  const Q: V3 = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
  return {
    r: [xp * P[0] + yp * Q[0], xp * P[1] + yp * Q[1], xp * P[2] + yp * Q[2]],
    v: [vx * P[0] + vy * Q[0], vx * P[1] + vy * Q[1], vx * P[2] + vy * Q[2]],
  };
}

const sample = (t: number, el: Elements): OrbitSample => ({
  t, a: el.a, e: el.e, i: el.i, raan: el.raan, argp: el.argp,
  perigeeAlt: el.a * (1 - el.e) - R_HEIGHT, apogeeAlt: el.a * (1 + el.e) - R_HEIGHT,
});

// ─── Cowell ─────────────────────────────────────────────────────────────────

/** The boxes of `ForceModel` as the core's forces. */
function coreForces(f: ForceModel): Forces {
  const field = f.j2 && f.j3j4 ? { degree: 20, order: 20 }
    : f.j2 ? { degree: 2, order: 0 }
      : f.j3j4 ? { degree: 20, order: 20, withoutJ2: true }
        : { degree: 0, order: 0 };
  return { field, sun: f.sun, moon: f.moon, radiation: f.srp, drag: f.drag ? { model: 'msis', activity: f.activity } : null };
}

const tuple = (p: { x: number; y: number; z: number }): V3 => [p.x, p.y, p.z];

function cowell(r0: V3, v0: V3, epoch: Jd2, o: PropagationOptions): PropagationResult {
  const eop = o.eop ?? zeroEop;
  const sc = o.spacecraft;
  const n = o.samples ?? 600;
  const times = Array.from({ length: n + 1 }, (_, k) => (k === n ? o.duration : (k * o.duration) / n));
  const start = temeToGcrfState({ r: { x: r0[0], y: r0[1], z: r0[2] }, v: { x: v0[0], y: v0[1], z: v0[2] } }, epoch, eop);
  const samples: OrbitSample[] = [];
  let lifetime: number | null = null;
  const elementsAt = (s: State): Elements => {
    const teme = gcrfToTemeState(s, epoch, eop);
    return elementsOf(tuple(teme.r), tuple(teme.v));
  };
  const run = propagateCowell(start.r, start.v, epoch, {
    forces: coreForces(o.forces),
    body: { mass: sc.mass, srpArea: sc.area, cr: sc.cr, dragArea: sc.area, cd: sc.cd },
    eop, times, stop: 'reentry', recordShadow: false,
    ...(o.tolerance === undefined ? {} : { tolerance: o.tolerance }),
    ...(o.onProgress ? { onProgress: o.onProgress } : {}),
    onState: (k, s) => {
      const el = elementsAt(s);
      samples.push(sample(times[k], el));
      // the old propagator's second rule: the first sample after the epoch whose perigee is under the re-entry line
      if (!o.untilDown && k >= 1 && el.a * (1 - el.e) - R_HEIGHT < REENTRY_ALTITUDE) { lifetime = times[k]; return false; }
      return undefined;
    },
  });
  if (run.lifetime !== null && run.downState) {
    lifetime = run.lifetime;
    samples.push(sample(run.lifetime, elementsAt(run.downState)));
  }
  return { samples, lifetime, steps: run.steps };
}

// ─── mean elements ──────────────────────────────────────────────────────────

/**
 * Averaged drag rates of a and e over one revolution, by Gauss's equations
 * with the drag along the air-relative velocity, sampled in eccentric anomaly
 * (weighted by r/a, which turns them into mean anomaly). The elements are
 * TEME of the date `epoch` (UTC), the density is NRLMSISE-00 there
 * (`airDensity`, with the Earth orientation `eop`, zero when absent), and the
 * air turns with the Earth at the base's rotation rate.
 *
 * The air is all near the perigee of an eccentric orbit: in a transfer orbit
 * it is met over a few degrees of the revolution, which evenly spaced points
 * would step over. So the revolution is split where the height is some 300 km
 * above the perigee's (six scale heights and more), 24 points go into the arc
 * about the perigee and 12 into the rest; a near-circular orbit, whose height
 * varies less than that, is one arc of 24.
 */
const PERIGEE_ARC_HEIGHT = 300e3;

export function dragRates(el: Elements, epoch: Jd2, f: ForceModel, sc: Spacecraft, indices: Indices = indicesAt(f.activity, epoch.a + epoch.b), eop?: EopAt): { da: number; de: number } {
  const mu = GM;
  const W = EARTH_ROTATION_RATE;
  let da = 0, de = 0;
  const arc = (from: number, to: number, n: number): void => {
    const dE = (to - from) / n;
    for (let k = 0; k < n; k++) {
      const E = from + dE * (k + 0.5);
      const { r, v } = stateAt(el, E);
      const rn = Math.hypot(r[0], r[1], r[2]);
      const rho = airDensity(r, epoch, indices, eop);
      if (rho === 0) continue;
      const vr: V3 = [v[0] + W * r[1], v[1] - W * r[0], v[2]];
      const vm = Math.hypot(vr[0], vr[1], vr[2]);
      const kd = -0.5 * rho * sc.cd * (sc.area / sc.mass) * vm;
      const ad: V3 = [kd * vr[0], kd * vr[1], kd * vr[2]];
      // the arc's share of the revolution in mean anomaly: dM = (r/a) dE
      const w = (rn / el.a) * (dE / (2 * Math.PI));
      // da/dt = 2 a² / μ · (v · a_d)
      da += w * ((2 * el.a * el.a) / mu) * (v[0] * ad[0] + v[1] * ad[1] + v[2] * ad[2]);
      // de/dt = 2 (e + cos ν) a_t / v for a force along the velocity
      const vn = Math.hypot(v[0], v[1], v[2]);
      const at = (v[0] * ad[0] + v[1] * ad[1] + v[2] * ad[2]) / vn;
      const cE = Math.cos(E);
      const cosNu = (cE - el.e) / (1 - el.e * cE);
      de += w * ((2 * (el.e + cosNu)) / vn) * at;
    }
  };
  // the height above the perigee's is a e (1 − cos E)
  const ae = el.a * el.e;
  if (ae * 2 <= PERIGEE_ARC_HEIGHT) arc(0, 2 * Math.PI, 24);
  else {
    const Ec = Math.acos(1 - PERIGEE_ARC_HEIGHT / ae);
    arc(-Ec, Ec, 24);
    arc(Ec, 2 * Math.PI - Ec, 12);
  }
  return { da, de };
}

function meanElements(r0: V3, v0: V3, epoch: Jd2, o: PropagationOptions): PropagationResult {
  const f = o.forces, sc = o.spacecraft, eop = o.eop;
  let el = elementsOf(r0, v0);
  const every = o.duration / (o.samples ?? 600);
  const samples: OrbitSample[] = [sample(0, el)];
  let t = 0, steps = 0, nextSample = every, lifetime: number | null = null, lastProgress = 0;
  while (t < o.duration) {
    const rates = f.j2 ? secularRates(el.a, el.e, el.i) : { node: 0, perigee: 0 };
    const nMean = Math.sqrt(GM / el.a ** 3);
    // the date of the elements, and the day the activity is read for (a UTC Julian date in one number)
    const date: Jd2 = { a: epoch.a, b: epoch.b + t / 86400 };
    const jd = epoch.a + epoch.b + t / 86400;
    let drag = f.drag ? dragRates(el, date, f, sc, indicesAt(f.activity, jd), eop) : { da: 0, de: 0 };
    // a step that loses at most 0.5 % of the height above the reentry line
    const margin = el.a * (1 - el.e) - R_HEIGHT - REENTRY_ALTITUDE + 1000;
    let h = Math.min(STEP_MAX, o.duration - t);
    if (drag.da < 0) h = Math.max(60, Math.min(h, (0.005 * margin) / -drag.da));
    // a step of more than a day reads the indices' mean over it, not its first day's
    if (f.drag && h > 86400) {
      drag = dragRates(el, date, f, sc, indicesOver(f.activity, jd, jd + h / 86400), eop);
      if (drag.da < 0) h = Math.max(60, Math.min(h, (0.005 * margin) / -drag.da));
    }
    el = {
      ...el,
      a: el.a + drag.da * h,
      e: Math.max(0, Math.min(0.99, el.e + drag.de * h)),
      raan: (el.raan + rates.node * h + 4 * Math.PI) % (2 * Math.PI),
      argp: (el.argp + rates.perigee * h + 4 * Math.PI) % (2 * Math.PI),
      M: el.M + nMean * h,
    };
    t += h;
    steps++;
    if (el.a * (1 - el.e) - R_HEIGHT < REENTRY_ALTITUDE) { lifetime = t; samples.push(sample(t, el)); break; }
    if (t >= nextSample || t >= o.duration) { samples.push(sample(t, el)); nextSample += every; }
    if (o.onProgress && t / o.duration - lastProgress > 0.01) {
      lastProgress = t / o.duration;
      if (o.onProgress(lastProgress) === false) break;
    }
  }
  return { samples, lifetime, steps };
}

/** Carry an orbit forward from TEME `r0`, `v0` (m, m/s) of the UTC instant `epoch`. */
export function propagate(r0: V3, v0: V3, epoch: Jd2, o: PropagationOptions): PropagationResult {
  return o.method === 'cowell' ? cowell(r0, v0, epoch, o) : meanElements(r0, v0, epoch, o);
}
