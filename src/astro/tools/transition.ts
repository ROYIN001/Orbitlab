/**
 * The transition matrix of a flown arc (OE-7 Task 1, E-3; docs/development/plan/S20-3B-OE7.md, section 6): for the
 * arc `propagateCowell` flies from a state at an epoch, the 6 x 6 matrix of partial derivatives of the state at each
 * asked instant with respect to the state at the start. GCRF, the frame the propagator works in; metres, seconds,
 * m/s. Nothing here knows about a page, a covariance or a measurement.
 *
 * - The method is central differences of displaced runs, taken at a displacement d and at d / 2 and extrapolated:
 *   with M_d = (y(+d) - y(-d)) / 2d and M_h = (y(+d/2) - y(-d/2)) / d, a column is (4 M_h - M_d) / 3. Six components,
 *   four runs each, and the arc itself: 25 runs of the propagator.
 * - The displacements come from `phaseDisplacement`: the radial step and the along-track speed that each move the
 *   phase by `theta` radians by the end of the arc, capped at 1e-4 of the radius and of the speed. The bounds of the
 *   task are for the default, 1e-3. `theta` has no guard besides theta > 0: under about 1e-5 it gives displacements
 *   that the rounding of a run swamps.
 * - A run is `propagateCowell` with the caller's options, except that the caller's `onState` and `onProgress` are not
 *   passed on, `recordShadow` is false and the run's `onProgress` is this module's own. The options are not changed.
 * - The NaN result, `{ states: [], matrices: 36 NaN per instant asked, dr: NaN, dv: NaN }`, is what a refused input
 *   gives (see `transitionMatrices`) and what a run that throws gives. Nothing throws, and nothing is kept between
 *   calls.
 * - No limit of its own: the function sets no ceiling on steps or on time. An arc that drag brings down deep, with
 *   `stop` not 'reentry', can take minutes over 25 runs; `onProgress` is the caller's way to end it.
 * - Radiation pressure through the shadow: the function returns numbers for such an arc, and no test holds them,
 *   because the reference does not agree with itself beyond 1e-4 there (docs/development/reports/P3-precheck.md,
 *   section 2). A caller that offers such a model says so on its screen.
 */
import { EGM2008_20 } from '../base/egm2008-20';
import type { State } from '../base/frames';
import type { V3 } from '../base/geodesy';
import type { Jd2 } from '../base/time';
import { type CowellOptions, propagateCowell } from '../propagate/core';

export interface TransitionOptions {
  /** The phase, in radians, that the displacement moves by the end of the arc. Default 1e-3. */
  theta?: number;
  /** Called with the fraction done of all the runs together, never falling, 1 at the end; returning false (=== false) ends the work and null is returned. */
  onProgress?: (fraction: number) => boolean | void;
}
export interface Transition {
  /** GCRF, the arc itself (no displacement): one per entry of `o.times` that the arc reached. */
  states: State[];
  /** Always one per entry of `o.times`: d(r, v at that time) / d(r0, v0), row-major, 36 numbers; rows and columns in the order x, y, z, vx, vy, vz. */
  matrices: number[][];
  /** The displacements the rule chose: m, and m/s. */
  dr: number;
  dv: number;
}

/** The fraction of the radius and of the speed that a displacement never passes. */
const CAP = 1e-4;
/** The arc, and four displaced runs for each of the six components. */
const RUNS = 25;

const finite = (...a: number[]) => a.every(Number.isFinite);
const six = (s: State) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const nanMatrix = (): number[] => new Array<number>(36).fill(NaN);
const identity = (): number[] => Array.from({ length: 36 }, (_, i) => (i % 7 === 0 ? 1 : 0));

/**
 * The displacements alone, for an arc of `span` seconds. With R = |r0|, V = |v0|, a = 1 / (2/R - V^2/GM) and
 * n = sqrt(GM / a^3): dr = min(theta R^2 / (3 n span a), 1e-4 R) and dv = min(theta GM / (3 n span a V), 1e-4 V).
 * A radial dr changes the axis by 2 a^2 dr / R^2, an along-track dv by 2 a^2 V dv / GM, and an axis changed by da
 * moves the mean anomaly by 1.5 n span da / a after the span, so each moves the phase by theta at the arc's end.
 * GM is `EGM2008_20.gm` whatever field the arc is flown in: it sizes a displacement and enters no physics. A span of
 * 0, of either sign, gives the two caps by a branch of its own (the formula alone gives -Infinity for -0).
 * `{ dr: NaN, dv: NaN }` unless every input is finite, theta > 0, span >= 0, R > 0, V > 0, a is finite and above 0
 * (an ellipse at this GM), and both displacements come out finite and above 0 (at magnitudes no orbit and no span
 * has, a^3 underflows or the denominator overflows, and the formula gives NaN or 0).
 */
export function phaseDisplacement(r0: V3, v0: V3, span: number, theta = 1e-3): { dr: number; dv: number } {
  const gm = EGM2008_20.gm;
  const R = Math.hypot(r0.x, r0.y, r0.z), V = Math.hypot(v0.x, v0.y, v0.z);
  const a = 1 / (2 / R - V * V / gm);
  if (!finite(r0.x, r0.y, r0.z, v0.x, v0.y, v0.z, span, theta, a) || !(theta > 0 && span >= 0 && R > 0 && V > 0 && a > 0)) {
    return { dr: NaN, dv: NaN };
  }
  const k = theta / (3 * Math.sqrt(gm / a ** 3) * span * a);
  const dr = span === 0 ? CAP * R : Math.min(k * R * R, CAP * R), dv = span === 0 ? CAP * V : Math.min(k * gm / V, CAP * V);
  return finite(dr, dv) && dr > 0 && dv > 0 ? { dr, dv } : { dr: NaN, dv: NaN };
}

/**
 * The transition matrices of the arc `propagateCowell(r0, v0, epoch, o)` flies. null only when `onProgress` ended it.
 *
 * Refused, by a guard before any run, with the NaN result: a non-finite number in `r0`, `v0`, `epoch`, `o.times` or
 * `theta`; `o.times` empty, with a negative entry or with an entry smaller than the one before it (equal entries are
 * allowed); a `phaseDisplacement` of NaN; and an arc this version does not carry: `o.thrust` given, `o.backwardGravity`
 * true or `o.stop` 'reentry'. The rest of `o` is the propagator's to judge.
 *
 * The span is the last entry of `o.times`, and one pair of displacements serves every instant. An instant of 0 gives
 * the identity by a branch of its own; if every instant is 0 only the arc is flown, and `onProgress` is called once,
 * with 1. Where any run returned fewer states than instants (the propagator does this when a state stops being
 * finite) the matrices of the instants that run did not reach are NaN, and so is a matrix with any non-finite entry.
 * `onProgress` is called with (k + f) / 25 when run k, from 0, reports a fraction f, and with (k + 1) / 25 when it
 * ends.
 */
export function transitionMatrices(r0: V3, v0: V3, epoch: Jd2, o: CowellOptions, t?: TransitionOptions): Transition | null {
  const times = o.times, count = times.length;
  const refused = (): Transition => ({ states: [], matrices: times.map(nanMatrix), dr: NaN, dv: NaN });
  if (count === 0 || o.thrust !== undefined || o.backwardGravity === true || o.stop === 'reentry') return refused();
  for (let i = 0; i < count; i++) {
    if (!Number.isFinite(times[i]) || times[i] < 0 || (i > 0 && times[i] < times[i - 1])) return refused();
  }
  const span = times[count - 1];
  const { dr, dv } = phaseDisplacement(r0, v0, span, t?.theta);
  if (!finite(epoch.a, epoch.b, dr, dv)) return refused();

  try {
    const total = span === 0 ? 1 : RUNS;
    let run = 0, ended = false;
    /** The caller's `onProgress`; false once it has returned false, and it is not called again. */
    const tell = (fraction: number): boolean => {
      if (!ended && t?.onProgress?.(fraction) === false) ended = true;
      return !ended;
    };
    const options: CowellOptions = {
      ...o, onState: undefined, recordShadow: false, onProgress: (f) => tell((run + f) / total),
    };
    /** One run, with component `j` of the start state moved by `d` (j < 0: the arc itself); null when it was ended. */
    const fly = (j: number, d: number): State[] | null => {
      const y = [r0.x, r0.y, r0.z, v0.x, v0.y, v0.z];
      if (j >= 0) y[j] += d;
      const { states } = propagateCowell({ x: y[0], y: y[1], z: y[2] }, { x: y[3], y: y[4], z: y[5] }, epoch, options);
      return !ended && tell(++run / total) ? states : null;
    };

    const arc = fly(-1, 0);
    if (!arc) return null;
    let reached = arc.length;
    const matrices = times.map(nanMatrix);
    for (let j = 0; j < 6 && span !== 0; j++) {
      const d = j < 3 ? dr : dv;
      const runs: State[][] = [];
      for (const move of [d, -d, d / 2, -d / 2]) {
        const states = fly(j, move);
        if (!states) return null;
        runs.push(states);
        reached = Math.min(reached, states.length);
      }
      for (let i = 0; i < reached; i++) {
        const [plus, minus, plusHalf, minusHalf] = runs.map((states) => six(states[i]));
        for (let row = 0; row < 6; row++) {
          const whole = (plus[row] - minus[row]) / (2 * d), half = (plusHalf[row] - minusHalf[row]) / d;
          matrices[i][6 * row + j] = (4 * half - whole) / 3;
        }
      }
    }
    return {
      states: arc,
      matrices: matrices.map((m, i) => (times[i] === 0 ? identity() : i < reached && finite(...m) ? m : nanMatrix())),
      dr, dv,
    };
  } catch {
    return refused();
  }
}
