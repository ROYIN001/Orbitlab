/**
 * The Cowell core of the long-term propagator (docs/development/plan/S20-WO.md, section 7, "The interface"):
 * the equations of motion in GCRF under the forces asked for, integrated by the Dormand–Prince pair of order 8
 * (dop853.ts) with Hairer's step control, the dense output of order 7 for the times asked, and the edges of the
 * Earth's shadow and the re-entry line located and stepped on.
 *
 * The forces, each switchable:
 * - **the field** of EGM2008 to the degree and order asked (`EGM2008_20`, the base's `fieldAcceleration`), in
 *   the Earth-fixed frame; degree 0 is the central term with the field's GM, taken in GCRF;
 * - **the Sun and the Moon** of the base, each as its direct pull less its pull on the Earth's centre;
 * - **radiation pressure** on a sphere, P (D / d)² C_R A / m along the Sun-to-spacecraft direction, times the
 *   lighting ratio of the WGS-84 ellipsoid's conical shadow (shadow.ts);
 * - **drag**, −½ ρ C_D (A / m) |v_r| v_r, in air turning with the Earth about the Earth-fixed z axis at the
 *   base's rotation rate (ω × r formed in the Earth-fixed frame and turned back); ρ either NRLMSISE-00 at the
 *   Earth-fixed position (its geodetic place from `geodeticFromEcef`, the local solar time UT + longitude / 15
 *   as the model's authors ask for it, the indices of the day) or an exponential atmosphere on the height above
 *   the ellipsoid.
 *
 * The time-only part (frames, Sun, Moon) comes from environment.ts, interpolated between hourly nodes unless
 * asked otherwise. Metres, metres per second, seconds after the epoch (SI); the epoch a two-part UTC date.
 */
import { EGM2008_20 } from '../base/egm2008-20';
import { EARTH_ROTATION_RATE, framesAt, matT, matVec, type State } from '../base/frames';
import { type V3 as Vec3, geodeticFromEcef } from '../base/geodesy';
import { fieldAcceleration, type GravityField } from '../base/gravity';
import { type Jd2, utcToTt } from '../base/time';
import { type Activity, indicesAt } from './activity';
import { msisInputEarthFixed, TOP_OF_ATMOSPHERE } from './density';
import { dop853Dense, dop853ErrorNorm, dop853Step, stageStore } from './dop853';
import { type Environment, type EnvironmentAt, exactEnvironment, interpolatedEnvironment } from './environment';
import { msisDensity, type MsisInput } from './msis';
import { lightingOf, lightingRatio, shadowAngles, shadowFunctions, type Lighting } from './shadow';

// ---- the interface

export type Field = { degree: number; order: number; withoutJ2?: boolean };
export type Drag =
  | { model: 'msis'; activity: Activity }
  | { model: 'exponential'; rho0: number; h0: number; scaleHeight: number };
export interface Forces { field: Field; sun: boolean; moon: boolean; radiation: boolean; drag: Drag | null }
/** kg, m², m² */
export interface Body { mass: number; srpArea: number; cr: number; dragArea: number; cd: number }
export interface Constants {
  /** m³/s² */
  gmSun: number; gmMoon: number;
  /** N/m² at referenceDistance */
  radiationPressure: number;
  /** m */
  referenceDistance: number; sunRadius: number;
}

/**
 * The app's constants: the Sun's GM as the app has it, the Moon's DE441's (both equal to MU_SUN and MU_MOON of
 * src/physics/lunar/ephemeris.ts, which a test holds bit for bit), the radiation pressure 1361 W/m² over the
 * speed of light at 1 au (D-41), the IAU's au and nominal solar radius.
 */
export const DEFAULT_CONSTANTS: Readonly<Constants> = Object.freeze({
  gmSun: 1.32712440018e20,
  gmMoon: 4.902800066e12,
  radiationPressure: 1361 / 299792458,
  referenceDistance: 149597870700,
  sunRadius: 695700000,
});

/** UT1 − UTC (s) and the pole (rad) at a UTC instant. */
export type EopAt = (utc: Jd2) => { dut1: number; xp: number; yp: number };

export interface CowellOptions {
  forces: Forces; body: Body; constants?: Partial<Constants>; eop: EopAt;
  /** Optional constant thrust for this entire segment. GCRF, N and kg/s.
   * body.mass is mass at ignition. Split the run at each start and cutoff. */
  thrust?: { force: Vec3; flow: number };
  /** Gravity-only coast into the past. Times are positive elapsed seconds
   * before epoch. Velocities retain their physical, forward-time sign. */
  backwardGravity?: boolean;
  /** Optional refinement of geometric GCRF positions (m) after the base
   * evaluation, including interpolation. Also used for shadow contacts. */
  refinePosition?: (tt: Jd2, body: 'sun' | 'moon', r: Vec3) => Vec3;
  /**
   * SI seconds after the epoch, ascending, 0 allowed, the last the span's end. A state is returned for each, from
   * the dense output; no step is cut to land on one, except the last step, which is cut to end at the span's end.
   */
  times: number[];
  /** default 1e-13: the scaled error test of the step control */
  tolerance?: number;
  /** default 'interpolated' */
  environment?: 'interpolated' | 'exact';
  /** default 'none'; 'reentry' ends the run where the distance from the centre less 6,378,137 m falls below 60 km */
  stop?: 'reentry' | 'none';
  /** called as the state for times[index] is formed; returning false ends the run there */
  onState?: (index: number, s: State) => boolean | void;
  /** default true; false leaves `shadowEvents` empty (the edges are still located and stepped on) */
  recordShadow?: boolean;
  /** called at most once per 1 % of the span; returning false (=== false) ends the run there, `lifetime` null */
  onProgress?: (fraction: number) => boolean | void;
}

export type ShadowEventKind = 'penumbra-in' | 'umbra-in' | 'umbra-out' | 'penumbra-out';
export interface CowellResult {
  /** GCRF, one per entry of `times`, fewer if it came down or was ended */
  states: State[];
  /** s after the epoch, null if it did not come down */
  lifetime: number | null;
  /** GCRF, the state at `lifetime`; null if it did not come down */
  downState: State | null;
  steps: number;
  initialLighting: Lighting;
  /** t in s after the epoch */
  shadowEvents: { t: number; kind: ShadowEventKind }[];
}

/** The re-entry line: the distance from the centre less this radius, m … */
const REENTRY_DATUM = 6378137;
/** … below this, m. */
const REENTRY_HEIGHT = 60e3;
/** Edges are located to this, s (or to neighbouring doubles, where those are further apart); one this close to a
 * step's start is not cut to. */
const LOCATE = 1e-7, EDGE_AT_START = 1e-6;
/** The first step, s. */
const FIRST_STEP = 60;

// ---- the secular rates and TEME

/** J2 of the field: C̄(2,0) = −J2 / √5 turned round. */
const J2_FIELD = -EGM2008_20.c[3] * Math.sqrt(5);

/**
 * J2's secular rates of the node and the perigee, rad/s, with the field's GM, radius and J2: with n = √(GM/a³),
 * p = a(1 − e²) and k = 1.5 J2 (R/p)² n, node = −k cos i and perigee = k (2 − 2.5 sin² i).
 */
export function secularRates(a: number, e: number, i: number): { node: number; perigee: number } {
  const n = Math.sqrt(EGM2008_20.gm / a ** 3), p = a * (1 - e * e);
  const k = 1.5 * J2_FIELD * (EGM2008_20.radius / p) ** 2 * n;
  return { node: -k * Math.cos(i), perigee: k * (2 - 2.5 * Math.sin(i) ** 2) };
}

/** A TEME state of the instant in GCRF: turned by the transpose of `framesAt(utc, eop(utc)).gcrfToTeme`. */
export function temeToGcrfState(s: State, utc: Jd2, eop: EopAt): State {
  const m = matT(framesAt(utc, eop(utc)).gcrfToTeme);
  return { r: matVec(m, s.r), v: matVec(m, s.v) };
}

/** A GCRF state in TEME of the instant: turned by `framesAt(utc, eop(utc)).gcrfToTeme` (TEME taken as inertial). */
export function gcrfToTemeState(s: State, utc: Jd2, eop: EopAt): State {
  const m = framesAt(utc, eop(utc)).gcrfToTeme;
  return { r: matVec(m, s.r), v: matVec(m, s.v) };
}

// ---- the force model

const at = (n: number, m: number) => (n * (n + 1)) / 2 + m;
/** EGM2008_20 without its C̄(2,0) term. */
const FIELD_WITHOUT_J2: GravityField = (() => {
  const c = [...EGM2008_20.c];
  c[at(2, 0)] = 0;
  return { ...EGM2008_20, c };
})();

const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** The acceleration's parts that need the environment, and the right-hand side y' = (v, a). */
function forceModel(o: CowellOptions, k: Constants, env: EnvironmentAt | null, epoch: Jd2) {
  const { field, sun, moon, radiation, drag } = o.forces;
  const b = o.body;
  const gm = EGM2008_20.gm;
  const gravity = field.withoutJ2 ? FIELD_WITHOUT_J2 : EGM2008_20;
  const msisIn: MsisInput = { doy: 1, sec: 0, alt: 0, lat: 0, lon: 0, lst: 0, f107a: 0, f107: 0, ap: 0 };
  const day0 = epoch.a + epoch.b;
  const w = EARTH_ROTATION_RATE;
  const third = (mu: number, s: Vec3, r: Vec3, a: number[]) => {
    const dx = s.x - r.x, dy = s.y - r.y, dz = s.z - r.z;
    const nd = Math.hypot(dx, dy, dz), ns = Math.hypot(s.x, s.y, s.z);
    const kd = mu / (nd * nd * nd), ks = -mu / (ns * ns * ns);
    a[0] += kd * dx + ks * s.x; a[1] += kd * dy + ks * s.y; a[2] += kd * dz + ks * s.z;
  };
  const accel = (t: number, r: Vec3, v: Vec3, a: number[]): void => {
    const mass = o.thrust ? b.mass - t * o.thrust.flow : b.mass;
    const e: Environment | null = env ? env(t) : null;
    if (field.degree === 0) {
      const rn = Math.hypot(r.x, r.y, r.z), c = -gm / (rn * rn * rn);
      a[0] = c * r.x; a[1] = c * r.y; a[2] = c * r.z;
    } else {
      const g = matVec(e!.MT, fieldAcceleration(gravity, matVec(e!.M, r), field.degree, field.order));
      a[0] = g.x; a[1] = g.y; a[2] = g.z;
    }
    if (sun) third(k.gmSun, e!.sun!, r, a);
    if (moon) third(k.gmMoon, e!.moon!, r, a);
    if (radiation) {
      const s = e!.sun!;
      const ratio = lightingRatio(shadowAngles(matVec(e!.M, r), matVec(e!.M, s), k.sunRadius));
      if (ratio !== 0) {
        const dx = r.x - s.x, dy = r.y - s.y, dz = r.z - s.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        const p = ratio * k.radiationPressure * k.referenceDistance * k.referenceDistance / d2;
        const c = p / Math.sqrt(d2) * b.cr * b.srpArea / mass;
        a[0] += c * dx; a[1] += c * dy; a[2] += c * dz;
      }
    }
    if (drag) {
      const ri = matVec(e!.M, r);
      let rho: number;
      if (drag.model === 'exponential') {
        rho = drag.rho0 * Math.exp(-(geodeticFromEcef(ri).h - drag.h0) / drag.scaleHeight);
      } else {
        const input = msisInputEarthFixed(ri, e!.utc, indicesAt(drag.activity, day0 + t / 86400), msisIn);
        rho = input.alt * 1000 > TOP_OF_ATMOSPHERE ? 0 : msisDensity(input);
      }
      if (rho > 0) {
        const va = matVec(e!.MT, vec(-w * ri.y, w * ri.x, 0));
        const rx = v.x - va.x, ry = v.y - va.y, rz = v.z - va.z;
        const c = -0.5 * rho * b.cd * b.dragArea / mass * Math.hypot(rx, ry, rz);
        a[0] += c * rx; a[1] += c * ry; a[2] += c * rz;
      }
    }
    if (o.thrust) {
      const { x, y, z } = o.thrust.force;
      a[0] += x / mass; a[1] += y / mass; a[2] += z / mass;
    }
  };
  const acc = [0, 0, 0];
  let evaluations = 0;
  const rhs = (t: number, y: Float64Array, out: Float64Array): void => {
    evaluations++;
    accel(t, vec(y[0], y[1], y[2]), vec(y[3], y[4], y[5]), acc);
    out[0] = y[3]; out[1] = y[4]; out[2] = y[5];
    out[3] = acc[0]; out[4] = acc[1]; out[5] = acc[2];
  };
  return { rhs, count: () => evaluations };
}

// ---- the run

/** What a run cost, besides its accepted steps: for the reports, not part of the interface. */
export interface CowellCost { evaluations: number; attempted: number; rejected: number; denseOutputs: number; edgeEvaluations: number }

const toState = (y: Float64Array): State => ({ r: vec(y[0], y[1], y[2]), v: vec(y[3], y[4], y[5]) });

/** `propagateCowell` with what the run cost. */
export function propagateCowellWithCost(r0: Vec3, v0: Vec3, epoch: Jd2, o: CowellOptions): CowellResult & { cost: CowellCost } {
  const k: Constants = { ...DEFAULT_CONSTANTS, ...o.constants };
  const tol = o.tolerance ?? 1e-13;
  const times = o.times;
  if (times.length === 0) throw new Error('propagateCowell: no times');
  for (let i = 0; i < times.length; i++) {
    if (!(times[i] >= 0) || (i > 0 && times[i] < times[i - 1])) throw new Error('propagateCowell: times must be ascending, from 0');
  }
  const span = times[times.length - 1];
  if (o.thrust) {
    const { force, flow } = o.thrust;
    if (![o.body.mass, force.x, force.y, force.z, flow, span].every(Number.isFinite)
      || flow < 0 || !(o.body.mass - span * flow > 0)) throw new RangeError('Invalid powered segment');
  }
  const f = o.forces;
  if (o.backwardGravity && (o.thrust || f.sun || f.moon || f.radiation || f.drag))
    throw new RangeError('Gravity-only backward coast required');
  const needSun = f.sun || f.radiation;
  const needEnv = f.field.degree > 0 || needSun || f.moon || f.drag !== null;
  const make = o.environment === 'exact' || o.backwardGravity ? exactEnvironment : interpolatedEnvironment;
  const refine = o.refinePosition;
  const adjusted = (at: EnvironmentAt): EnvironmentAt => !refine ? at : t => {
    const e = at(t), tt = utcToTt(e.utc);
    return { ...e, sun: e.sun && refine(tt, 'sun', e.sun), moon: e.moon && refine(tt, 'moon', e.moon) };
  };
  const env = needEnv ? adjusted(make(epoch, o.eop, { sun: needSun, moon: f.moon })) : null;
  const { rhs: forward, count } = forceModel(o, k, env, epoch);
  // dY(epoch − s)/ds = −f(−s,Y). Evaluate the field at the earlier
  // orientation too, including the Earth-orientation table.
  const rhs: typeof forward = !o.backwardGravity ? forward : (s, y, out) => {
    forward(-s, y, out);
    for (let i = 0; i < 6; i++) out[i] = -out[i];
  };
  const recordShadow = o.recordShadow ?? true;

  // the lighting at the epoch, from the run's own environment where it has the Sun
  const envSun = env && needSun ? env : adjusted(exactEnvironment(epoch, o.eop, { sun: true, moon: false }));
  const sunlit = (t: number, r: Vec3) => {
    const e = envSun(t);
    return shadowAngles(matVec(e.M, r), matVec(e.M, e.sun!), k.sunRadius);
  };
  const y0 = Float64Array.of(r0.x, r0.y, r0.z, v0.x, v0.y, v0.z);
  const initialLighting = lightingOf(lightingRatio(sunlit(0, r0)));

  // the edge functions: [penumbra, umbra] with radiation pressure, the re-entry line with the stop; negative inside
  const kinds: ('penumbra' | 'umbra' | 'reentry')[] = [];
  if (f.radiation) kinds.push('penumbra', 'umbra');
  if (o.stop === 'reentry') kinds.push('reentry');
  let edgeEvaluations = 0;
  const g = (t: number, y: Float64Array): number[] => {
    edgeEvaluations++;
    const out: number[] = [];
    if (f.radiation) out.push(...shadowFunctions(sunlit(t, vec(y[0], y[1], y[2]))));
    if (o.stop === 'reentry') out.push(Math.hypot(y[0], y[1], y[2]) - REENTRY_DATUM - REENTRY_HEIGHT);
    return out;
  };

  const states: State[] = [];
  const shadowEvents: CowellResult['shadowEvents'] = [];
  let lifetime: number | null = null, downState: State | null = null;
  let steps = 0, attempted = 0, rejected = 0, denseOutputs = 0;
  const result = () => ({
    states, lifetime, downState, steps, initialLighting, shadowEvents,
    cost: { evaluations: count(), attempted, rejected, denseOutputs, edgeEvaluations },
  });

  // the states asked for, up to and including time `upTo`; false when onState ended the run
  let next = 0;
  const emit = (upTo: number, tn: number, yn: Float64Array, dense: ((tau: number) => Float64Array) | null): boolean => {
    while (next < times.length && times[next] <= upTo + 1e-9) {
      const s = toState(Math.abs(times[next] - tn) < 1e-9 ? yn : dense!(times[next]));
      states.push(s);
      if (o.onState && o.onState(next, s) === false) { next++; return false; }
      next++;
    }
    return true;
  };
  const edge = (kind: 'penumbra' | 'umbra' | 'reentry', te: number, dir: number): void => {
    if (kind === 'reentry' || !recordShadow) return;
    shadowEvents.push({ t: te, kind: `${kind}-${dir < 0 ? 'in' : 'out'}` as ShadowEventKind });
  };

  let gPrev = kinds.length ? g(0, y0) : null;
  if (o.stop === 'reentry' && gPrev![gPrev!.length - 1] < 0) {
    // below the line at the epoch; if onState ends the run at the epoch's state, it did not come down
    if (emit(0, 0, y0, null)) { lifetime = 0; downState = toState(y0); }
    return result();
  }
  if (!emit(0, 0, y0, null)) return result();

  const K = stageStore(6);
  let k0 = new Float64Array(6);
  rhs(0, y0, k0);
  let t = 0, y: Float64Array = y0, h = FIRST_STEP, lastRejected = false, lastProgress = 0;
  let target = span;
  let pending: { te: number; i: number; dir: number } | null = null;
  const scale = new Float64Array(6);
  while (t < span) {
    if (t + h >= target) h = target - t;
    K[0].set(k0);
    const yn = dop853Step(rhs, t, y, h, K);
    attempted++;
    const rn = Math.hypot(yn[0], yn[1], yn[2]), vn = Math.hypot(yn[3], yn[4], yn[5]);
    for (let j = 0; j < 6; j++) scale[j] = tol * (j < 3 ? rn : vn);
    const err = dop853ErrorNorm(K, h, scale);
    const fac = 0.9 * Math.max(err, 1e-300) ** (-1 / 8);
    if (err > 1) { h *= Math.max(1 / 3, Math.min(1, fac)); rejected++; lastRejected = true; continue; }
    const tn = t + h;
    let dense: ((tau: number) => Float64Array) | null = null;
    const denseOf = () => { if (!dense) { dense = dop853Dense(rhs, t, y, h, yn, K); denseOutputs++; } return dense; };
    if (gPrev && !pending) {
      const gN = g(tn, yn);
      const changed: number[] = [];
      for (let i = 0; i < gN.length; i++) if (Math.sign(gN[i]) !== Math.sign(gPrev[i]) && gN[i] !== 0) changed.push(i);
      if (changed.length) {
        const d = denseOf();
        let best: { te: number; i: number; dir: number } | null = null;
        for (const i of changed) {
          let lo = t, hi = tn;
          const sLo = Math.sign(gPrev[i]);
          // to 1e-7 s, or to neighbouring doubles where those are further apart (from 2^29 s, about 17 years)
          while (hi - lo > LOCATE) {
            const mid = 0.5 * (lo + hi);
            if (mid <= lo || mid >= hi) break;
            if (Math.sign(g(mid, d(mid))[i]) === sLo) lo = mid; else hi = mid;
          }
          const te = 0.5 * (lo + hi);
          if (!best || te < best.te) best = { te, i, dir: Math.sign(gN[i]) };
        }
        if (best!.te - t > EDGE_AT_START) {
          // go to the edge: the step is not taken, but taken again, cut to end there
          pending = best; target = best!.te; h = best!.te - t; lastRejected = false;
          continue;
        }
        // the edge is at the step's start: the step is taken as it is
        edge(kinds[best!.i], best!.te, best!.dir);
        if (kinds[best!.i] === 'reentry') {
          // the states asked for up to the edge; if onState ends the run at one of them, it did not come down
          if (emit(best!.te, tn, yn, d)) { lifetime = best!.te; downState = toState(d(best!.te)); }
          return result();
        }
      }
      gPrev = gN;
    }
    // the states asked for within the step
    const more = next < times.length && times[next] <= tn + 1e-9;
    const going = more ? emit(tn, tn, yn, denseOf()) : true;
    t = tn; y = yn; k0 = Float64Array.from(K[12]); steps++;
    if (!going) return result();
    if (pending && Math.abs(t - pending.te) < 1e-9) {
      edge(kinds[pending.i], pending.te, pending.dir);
      if (kinds[pending.i] === 'reentry') { lifetime = pending.te; downState = toState(y); return result(); }
      gPrev = g(t, y);
      gPrev[pending.i] = pending.dir;   // the side it is going to
      pending = null; target = span;
    }
    h *= lastRejected ? Math.min(1, fac) : Math.min(6, Math.max(1 / 3, fac));
    lastRejected = false;
    if (span - t < 1e-9) t = span;
    if (o.onProgress && t / span - lastProgress > 0.01) {
      lastProgress = t / span;
      if (o.onProgress(lastProgress) === false) return result();
    }
  }
  return result();
}

/** Carry a GCRF state from `epoch` (UTC) under `o.forces`; see `CowellOptions` and `CowellResult`. */
export function propagateCowell(r0: Vec3, v0: Vec3, epoch: Jd2, o: CowellOptions): CowellResult {
  const r = propagateCowellWithCost(r0, v0, epoch, o);
  return {
    states: r.states, lifetime: r.lifetime, downState: r.downState, steps: r.steps,
    initialLighting: r.initialLighting, shadowEvents: r.shadowEvents,
  };
}
