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
 * - **Mean elements** (`method: 'mean'`): the orbit's first-order Brouwer mean elements (short-period.ts)
 *   carried in midpoint steps of up to five days by their averaged rates — J2's secular turn of the node and the
 *   perigee (`secularRates`, the field's constants) and its rates of the second order, secular and long-period
 *   (`j2SecondRates`, j2-second.ts), the averaged rates of the eccentricity vector, the
 *   inclination and the node under the field's zonals of degree 3 to 20 when the field beyond J2 is on
 *   (`zonalRates`, zonal-rates.ts; no tesseral term), and drag's loss of energy and
 *   eccentricity, with its rates of the inclination, the node and the perigee in air that turns with the Earth,
 *   found by averaging the drag over one revolution (Gauss's equations, 24 points in eccentric
 *   anomaly, 36 for an eccentric orbit, most of them near its perigee), each point at the radius where the orbit
 *   is under J2, not on the mean ellipse (`radiusShortPeriod`). Sun, Moon and sunlight are left out, and so is
 *   `tolerance`. Decades in seconds: the answer to "how long will it stay up?".
 *
 * `state` says what the state handed in is (docs/development/plan/S20-audit-followup.md, section 3.2):
 * 'osculating', a physical state; 'mean', a Kepler state that only carries mean elements. With `forces.j2` on,
 * the mean method converts an osculating state to mean elements (`meanFromOsc`) and the Cowell method a mean
 * state to the osculating state of the same instant (`oscFromMean`); the matching pairs run as before. With
 * `forces.j2` off a run is a Kepler run: no conversion and no radius term.
 *
 * Both stop when the perigee is below `REENTRY_ALTITUDE` (Cowell unless `untilDown`, at a sample), where a
 * satellite is lost within a revolution or two; the mean method ends at the line itself: its last step is cut so
 * that the last sample's perigee is within `LANDING` under it, and that sample's time is the lifetime; Cowell also stops where the satellite itself is 60 km above
 * the equatorial radius. Heights are a radius less 6,378,137 m.
 */
import { EGM2008_20 } from '../base/egm2008-20';
import { EARTH_ROTATION_RATE, type State } from '../base/frames';
import type { Jd2 } from '../base/time';
import { ECSS_LEVELS, indicesAt, indicesOver, type Activity, type Indices } from './activity';
import { type EopAt, type Forces, gcrfToTemeState, propagateCowell, secularRates, temeToGcrfState } from './core';
import { airDensity, zeroEop } from './density';
import { stateAt, type Elements, type V3 } from './elements';
import { j2SecondRates } from './j2-second';
import { elementsOfState, J2_FIELD, meanFromOsc, oscFromMean, radiusShortPeriod } from './short-period';
import { zonalRates } from './zonal-rates';

export { stateAt, type Elements, type V3 } from './elements';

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
/** The mean-element method's last step ends with the perigee within this under the re-entry line, m. */
const LANDING = 10;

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
  /**
   * what `r0`, `v0` are: a physical state ('osculating') or a Kepler state that only carries first-order
   * Brouwer mean elements under the field's J2 ('mean': a typed, preset or design orbit, an element set's mean
   * elements)
   */
  state: 'osculating' | 'mean';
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
  /** the mean method's step: the share of the height above the re-entry line one step may lose (default 0.005) */
  meanStepLoss?: number;
}

// ─── elements ───────────────────────────────────────────────────────────────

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
  if (o.state === 'mean' && o.forces.j2) ({ r: r0, v: v0 } = oscFromMean(elementsOfState(r0, v0)));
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
 * Averaged drag rates over one revolution, by Gauss's equations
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
 *
 * The elements are mean elements. With `f.j2` on, the density at each point is
 * read where the orbit is: the point is moved along its radius by J2's
 * first-order short-period term (`radiusShortPeriod`, whose average over the
 * revolution is not zero: some −9.7 km at 400 km on the equator, +4.6 km at
 * 98°); the velocity and the weights are those of the mean ellipse.
 *
 * Returned: `da` (m/s) and `de` (1/s), the rates of the size and the shape, `de` from the drag's part along the
 * velocity; and, from the same samples, what the air's turning with the Earth adds, with S, T and N the drag along
 * the radius, across it in the plane and along the orbit's normal, θ the argument of latitude, p = a(1 − e²) and
 * h = √(GM p): `di` = r cos θ N / h, dI/dt, and `sNode` = r sin θ N / h, sin I dΩ/dt (rad/s; N is 0 on an equatorial
 * orbit, and nothing is divided by sin I); and `eTurn` = [−p cos ν S + (p + r) sin ν T] / h, the rate of the
 * eccentricity vector at right angles to the direction ω gives it, e dω/dt without the node's share (1/s; no
 * division by e: on a circle it is the rate along the direction ω + 90°, and `de` the rate along ω).
 */
const PERIGEE_ARC_HEIGHT = 300e3;

export function dragRates(el: Elements, epoch: Jd2, f: ForceModel, sc: Spacecraft, indices: Indices = indicesAt(f.activity, epoch.a + epoch.b), eop?: EopAt): { da: number; de: number; di: number; sNode: number; eTurn: number } {
  const mu = GM;
  const W = EARTH_ROTATION_RATE;
  let da = 0, de = 0, di = 0, sNode = 0, eTurn = 0;
  // the orbit's normal, and what Gauss's equations for the plane and the perigee need
  const sI = Math.sin(el.i), nx = sI * Math.sin(el.raan), ny = -sI * Math.cos(el.raan), nz = Math.cos(el.i);
  const cw = Math.cos(el.argp), sw = Math.sin(el.argp), eta = Math.sqrt(1 - el.e * el.e);
  const p = el.a * eta * eta, hp = Math.sqrt(mu * p);
  const arc = (from: number, to: number, n: number): void => {
    const dE = (to - from) / n;
    for (let k = 0; k < n; k++) {
      const E = from + dE * (k + 0.5);
      const { r, v } = stateAt(el, E);
      const rn = Math.hypot(r[0], r[1], r[2]);
      // the point where the orbit is: moved along its radius by the short-period term, with J2
      const stretch = f.j2 ? 1 + radiusShortPeriod(el, E) / rn : 1;
      const rho = airDensity(f.j2 ? [r[0] * stretch, r[1] * stretch, r[2] * stretch] : r, epoch, indices, eop);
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
      // the same drag along the radius (S), across it in the plane (T) and along the normal (N)
      const sinNu = (eta * Math.sin(E)) / (1 - el.e * cE);
      const S = (r[0] * ad[0] + r[1] * ad[1] + r[2] * ad[2]) / rn;
      const T = ((ny * r[2] - nz * r[1]) * ad[0] + (nz * r[0] - nx * r[2]) * ad[1] + (nx * r[1] - ny * r[0]) * ad[2]) / rn;
      const N = nx * ad[0] + ny * ad[1] + nz * ad[2];
      di += w * ((rn * (cw * cosNu - sw * sinNu)) / hp) * N;
      sNode += w * ((rn * (sw * cosNu + cw * sinNu)) / hp) * N;
      eTurn += w * ((-p * cosNu * S + (p + rn) * sinNu * T) / hp);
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
  return { da, de, di, sNode, eTurn };
}

/**
 * The mean method's rates: a and e from drag (m/s, 1/s); J2's turns of the node and the perigee, of the first order
 * and the second (rad/s); the forcing of (ex, ey) = (e cos ω, e sin ω) and dI/dt, from the zonals beyond J2
 * (`zonalRates`), from J2 at the second order (`j2SecondRates`) and from drag (its `eTurn` at right angles to the
 * eccentricity vector, and its `di`); sin I dΩ/dt from the zonals and from drag.
 */
interface MeanRates { da: number; de: number; node: number; turn: number; fx: number; fy: number; di: number; sNode: number }

/** Every averaged rate the mean method carries, at mean elements `el` of the date `date`, with the activity `indices`. */
function meanRates(el: Elements, date: Jd2, indices: Indices, o: PropagationOptions): MeanRates {
  const f = o.forces;
  const zonal = f.j3j4 ? zonalRates(el) : { fx: 0, fy: 0, di: 0, sNode: 0 };
  const R: MeanRates = { da: 0, de: 0, node: 0, turn: 0, fx: zonal.fx, fy: zonal.fy, di: zonal.di, sNode: zonal.sNode };
  if (f.drag) {
    const drag = dragRates(el, date, f, o.spacecraft, indices, o.eop);
    R.da = drag.da; R.de = drag.de;
    R.fx -= drag.eTurn * Math.sin(el.argp); R.fy += drag.eTurn * Math.cos(el.argp);
    R.di += drag.di; R.sNode += drag.sNode;
  }
  if (f.j2) {
    const j2 = secularRates(el.a, el.e, el.i), second = j2SecondRates(el);
    R.node = j2.node + second.node; R.turn = j2.perigee + second.turn;
    R.fx += second.fx; R.fy += second.fy; R.di += second.di;
  }
  return R;
}

/**
 * The mean elements `h` seconds on at the rates `R`, held over the step.
 *
 * The plane: J2 turns the node at its rate (`node`, the first order and the second). The zonals beyond J2 and drag
 * move the inclination and the node, and J2 at the second order the inclination (with s = sin I);
 * where s ≥ 0.5 as I + İ h and Ω + (s dΩ/dt)/s · h, and nearer the equator (or 180°) through the inclination vector
 * s (cos Ω, sin Ω), whose change h (cos I İ, s dΩ/dt) along and across the node is regular: at I = 0 or 180°
 * exactly, where the node is undefined (sin π is 1.2e-16 in doubles, not 0), the step gives the vector the
 * direction the forcing has, and an orbit carried through the equator comes out on the other side with its
 * node turned by 180°, not clipped at 0 as a sum on I would be. The perigee turns back by cos I times this
 * turn of the node (the node's share of Gauss's equation for ω, which `zonalRates` and `dragRates` leave out), so
 * that the eccentricity vector stays where it is in space.
 *
 * The eccentricity vector, in the plane and measured from the node, is turned exactly by the perigee's rate
 * (θ = turn · h), so that a step of days turns it by tens of degrees without changing its length; drag changes the
 * length along the vector's own direction, which turns with it; the forcing F (the zonals', J2's long-period
 * forcing of the second order and drag's turning of the vector) is added as its integral over the turning step, h (sin θ/θ, (1 − cos θ)/θ) acting
 * on F as a rotation does. Without a forcing this is the old step: e + ė h, ω + ω̇ h.
 */
function advance(el: Elements, R: MeanRates, h: number): Elements {
  const wrap = (x: number): number => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const sI = Math.sin(el.i), cI = Math.cos(el.i);
  let i = el.i, nodeZonal = 0;
  if (R.di !== 0 || R.sNode !== 0) {
    if (sI >= 0.5) { i = el.i + R.di * h; nodeZonal = (R.sNode / sI) * h; }
    else {
      const along = sI + h * cI * R.di, across = h * R.sNode;
      const s1 = Math.min(1, Math.hypot(along, across));
      i = cI >= 0 ? Math.asin(s1) : Math.PI - Math.asin(s1);
      // the vector's turn from the old node; where it passed through the equator, along < 0 and the node turns by 180°
      nodeZonal = s1 > 0 ? Math.atan2(across, along) : 0;
    }
  }
  const th = R.turn * h - cI * nodeZonal;
  const s1 = Math.abs(th) < 1e-6 ? 1 - (th * th) / 6 : Math.sin(th) / th;
  const s2 = Math.abs(th) < 1e-6 ? th / 2 : (1 - Math.cos(th)) / th;
  const e0 = Math.max(0, el.e + R.de * h), w = el.argp + th;
  let ex = e0 * Math.cos(w), ey = e0 * Math.sin(w);
  if (R.fx !== 0 || R.fy !== 0) { ex += h * (s1 * R.fx - s2 * R.fy); ey += h * (s2 * R.fx + s1 * R.fy); }
  let e = Math.hypot(ex, ey);
  if (e > 0.99) { ex *= 0.99 / e; ey *= 0.99 / e; e = 0.99; }
  return {
    a: el.a + R.da * h,
    e,
    i,
    raan: wrap(el.raan + R.node * h + nodeZonal),
    argp: R.fx !== 0 || R.fy !== 0 ? wrap(Math.atan2(ey, ex)) : wrap(w),
    M: el.M + Math.sqrt(GM / el.a ** 3) * h,
  };
}

/** An ellipse: a and e finite, 0 ≤ e < 1, a above the radius heights are measured from. */
const isEllipse = (el: Elements): boolean => Number.isFinite(el.a) && el.e >= 0 && el.e < 1 && el.a > R_HEIGHT;
/** An ellipse whose perigee is on the re-entry line or above it: the only states the mean method takes rates from. */
const aloft = (el: Elements): boolean => isEllipse(el) && el.a * (1 - el.e) - R_HEIGHT >= REENTRY_ALTITUDE;

/**
 * The mean-element method (the head of this file). The run ends AT the re-entry line. A step whose middle or whose
 * end would not be `aloft` is not taken as it is: where the drag is strong the step's floor of 60 s can carry the
 * step's middle, or its end, far under the line or under the ground, where no rate means anything (the air's density
 * there is nil, and a step from such rates leaves the orbit where it was, for ever). Such a step is halved by
 * bisection, between a shorter step that ends aloft and one that does not, until it ends with the perigee within
 * `LANDING` under the line and its middle aloft: that is the last step, and its end the last sample.
 *
 * On an eccentric orbit near the line the bisection can find no such step. The perigee's rate under drag is there
 * the small difference of two large terms, (1 − e) da/dt and a de/dt, and can halve within half a step; the middle,
 * carried at the start's rates, is then under the line while the end, carried at the middle's rates, is still aloft
 * for every shorter step. The longest step found that stays aloft is then taken as a step, shorter than the step
 * rule's, and the run goes on from its end; its last step is found as above, so the last sample is still within
 * `LANDING` of the line.
 *
 * So no rate is taken from a state under the line; every sample of a run that starts from an ellipse is an ellipse;
 * and each pass moves the time on, by the step rule's time or by that shorter one, or ends the run. Until the first
 * step that is cut the steps are the step rule's own, floor included. A start under the line is down at the epoch:
 * lifetime 0 and its one sample. A start that is no ellipse (e ≥ 1, a not finite, or a under the radius heights are
 * measured from) gives its one sample as it is and no lifetime.
 */
function meanElements(r0: V3, v0: V3, epoch: Jd2, o: PropagationOptions): PropagationResult {
  const f = o.forces;
  const loss = o.meanStepLoss ?? 0.005;
  // the mean elements: an osculating state converted when J2 is on, a mean state (or any state without J2) as it is
  // (read with `elementsOfState`, which keeps the perigee's direction at i = 0 and the argument of latitude at e = 0)
  let el = o.state === 'osculating' && f.j2 ? meanFromOsc(r0, v0, J2_FIELD) : elementsOfState(r0, v0);
  const every = o.duration / (o.samples ?? 600);
  const samples: OrbitSample[] = [sample(0, el)];
  // a start under the line is down at the epoch (lifetime 0); from a state that is no ellipse nothing can be carried
  // (no lifetime)
  if (!aloft(el)) return { samples, lifetime: isEllipse(el) ? 0 : null, steps: 0 };
  let t = 0, steps = 0, nextSample = every, lifetime: number | null = null, lastProgress = 0;
  while (t < o.duration) {
    // the date of the elements, and the day the activity is read for (a UTC Julian date in one number)
    const date: Jd2 = { a: epoch.a, b: epoch.b + t / 86400 };
    const jd = epoch.a + epoch.b + t / 86400;
    let rates = meanRates(el, date, indicesAt(f.activity, jd), o);
    // a step that loses at most `loss` (0.5 %) of the height above the reentry line
    const margin = el.a * (1 - el.e) - R_HEIGHT - REENTRY_ALTITUDE + 1000;
    let h = Math.min(STEP_MAX, o.duration - t);
    if (rates.da < 0) h = Math.max(60, Math.min(h, (loss * margin) / -rates.da));
    // a step of more than a day reads the indices' mean over it, not its first day's
    if (f.drag && h > 86400) {
      rates = meanRates(el, date, indicesOver(f.activity, jd, jd + h / 86400), o);
      if (rates.da < 0) h = Math.max(60, Math.min(h, (loss * margin) / -rates.da));
    }
    // the midpoint step: the rates again at the elements and the date of the step's middle, with the activity of
    // the middle's day (or, for a step over a day, the mean over the step), and the whole step at those rates;
    // null where the middle is not aloft, since no rate is taken there
    const start = el, startRates = rates, t0 = t;
    const step = (dt: number): Elements | null => {
      const middle = advance(start, startRates, dt / 2);
      if (!aloft(middle)) return null;
      const indices = dt > 86400 ? indicesOver(f.activity, jd, jd + dt / 86400) : indicesAt(f.activity, jd + dt / 172800);
      return advance(start, meanRates(middle, { a: epoch.a, b: epoch.b + (t0 + dt / 2) / 86400 }, indices, o), dt);
    };
    let next = step(h), down = false;
    if (next === null || !aloft(next)) {
      // the step reaches the line: bisect between a step that ends aloft (`lo`, none yet) and one that does not (`hi`)
      // for the one that ends just under the line; `landed` is the shortest found that ends under it as an ellipse
      let lo = 0, hi = h, kept: Elements | null = null, landed: Elements | null = next !== null && isEllipse(next) ? next : null, landedAt = h;
      for (let k = 0; k < 200; k++) {
        const dt = 0.5 * (lo + hi);
        if (!(dt > lo && dt < hi)) break;
        const x = step(dt);
        if (x !== null && aloft(x)) { lo = dt; kept = x; continue; }
        hi = dt;
        if (x !== null && isEllipse(x)) {
          landed = x; landedAt = dt;
          if (x.a * (1 - x.e) - R_HEIGHT >= REENTRY_ALTITUDE - LANDING) break;
        }
      }
      // Three ways out. The first is the last step: the shortest found that ends under the line with its middle
      // aloft. The second is taken where no trial ended so: every trial that did not end aloft had its middle under
      // the line (an eccentric orbit near the line, where the perigee's rate can halve within half a step; see the
      // head of this function); the longest step found that ends aloft is an ordinary step, and the run goes on. The
      // third: no shorter step moves the time on, so the orbit is on the line and the run ends where it is.
      if (landed !== null) { next = landed; h = landedAt; down = true; }
      else if (kept !== null && t + lo > t) { next = kept; h = lo; }
      else { lifetime = t; if (samples[samples.length - 1].t !== t) samples.push(sample(t, el)); break; }
    }
    el = next;
    t += h;
    steps++;
    if (down) { lifetime = t; samples.push(sample(t, el)); break; }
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
