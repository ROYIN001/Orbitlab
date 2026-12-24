/**
 * An orbit fitted to observations (OE-8 Task 3, E-8; docs/development/plan/S20-3B-OE8.md, section 8): the state at
 * one instant that best explains a list of observations, by weighted least squares. It joins three engines: the
 * flight with its transition matrices (E-3, `transitionMatrices`), the observation models (E-7, `observe`) and the
 * fit (E-6, `fit`). One state, six parameters, GCRF, and drag as a seventh when it is asked; the radiation coefficient
 * is not fitted. Metres, metres per second, seconds, radians; the epoch a two-part UTC date. Nothing here knows about a page or a worker.
 *
 * - The model. For a trial state x at `epoch` the times are the observations' distinct `t`, ascending, and the UTC
 *   instant of a time t is `utcAfter(utcToTai(epoch), t)`, as the flight forms its own. Without partials, one
 *   `propagateCowell` run of the flight at those times; with partials, `transitionMatrices` of the same, which also
 *   gives the transition matrix Phi(t) for each. Neither is handed an `onState` or an `onProgress`.
 * - The site of an observation at t is an `ObservingSite` at that UTC instant: R and V by `itrfToGcrfState` of the
 *   site's `ecefFromGeodetic` with no velocity in ITRF, under `framesAt(utc, flight.eop(utc))`; A = -w^2 (R - (R . p) p),
 *   p the third row of `gcrfToPef` and w `EARTH_ROTATION_RATE`; east, north and up from `enuBasis` turned into GCRF by
 *   the transpose of `gcrfToItrf`. The sites do not hang on x, so they are formed once a call, before the fit.
 * - The computed value of an observation is `observe(kind, twoWay, state at t, site, field)`, or the position itself.
 *   Its residual is (observed - computed) / sigma, the azimuth's difference first brought into (-pi, pi]; its row of
 *   partials is the model's row times Phi(t), over sigma (a position's model rows are the identity's first three).
 *   The residuals are in the order of the observations and, inside one, of its `value`.
 * - With `drag` the seventh parameter is b = C_D A / m (S20-3B-followup.md, section 1): the flight's `body.cd` is moved
 *   to give the trial b, and the last column of partials is the model's row times `dragSensitivity`, whose step is a
 *   tenth of the start's b throughout. Without it every number is as if this option did not exist.
 * - A run that returns fewer states than times, or a `transitionMatrices` that returns null, makes the model return
 *   null (the fit then ends 'model' or steps back). `flights` counts 1 for each `propagateCowell` call and 25 for each
 *   `transitionMatrices` call, whatever came of it, and 4 for each `dragSensitivity` call.
 * - Refused, before any run and before the flight's `eop` is asked: no observation; a number that is not finite in
 *   `epoch`, `guess`, any site, an observation or `field`; `field.gm` not above 0; a flight with `thrust`,
 *   `backwardGravity` or `stop` 'reentry' (which `transitionMatrices` refuses); `drag` with a start that is not finite and above 0, or on a flight without
 *   drag or an area; a `t` below 0; a `sigma` not above 0
 *   or of another length than `value`; a `value` of the wrong length for its kind; `twoWay` with a position or the
 *   angles; a `site` that is not an index of `sites`, or not -1 for a position. The refusal is `fit` as E-6's 'input'
 *   (x the guess, NaN, empty residuals, counts 0), `state` and `covariance` NaN, `residuals` NaN of each observation's
 *   `value` length as given, and `flights` 0.
 * - The atmosphere is the caller's: the values are geometric (no refraction, no troposphere).
 * - Nothing throws unless the propagator does, nothing is kept between calls, and no input is changed.
 */
import { EARTH_ROTATION_RATE, framesAt, itrfToGcrfState, matT, matVec, type State } from '../base/frames';
import { ecefFromGeodetic, enuBasis } from '../base/geodesy';
import { type Jd2, utcToTai } from '../base/time';
import { type CowellOptions, propagateCowell } from '../propagate/core';
import { utcAfter } from '../propagate/environment';
import { dragSensitivity } from './drag';
import { fit, type Fit, type FitModel, type FitOptions } from './fit';
import { observe, type ObservationField, type ObservationKind, type ObservingSite } from './observe';
import { transitionMatrices } from './transition';

/** A site on the ground: geodetic latitude and longitude (rad) and height (m) on WGS 84. */
export interface GroundSite { lat: number; lon: number; height: number }

export interface Observation {
  /** SI seconds after the instant fitted at, the instant of reception; 0 or more. */
  t: number;
  kind: 'position' | ObservationKind;
  /** Range and range rate only: the two-way value (§7). False otherwise. */
  twoWay: boolean;
  /** Index into `sites`; -1 for a position. */
  site: number;
  /** position: GCRF metres, three numbers; azimuth-elevation: radians, two, geometric (no refraction); range: metres; range rate: m/s. */
  value: number[];
  /** One for each number of `value`, above 0. */
  sigma: number[];
}

export interface DetermineOptions {
  /** The flight, as `propagateCowell`'s, without `times`, `onState` and `onProgress`. Its `eop` also gives the sites' orientation. */
  flight: Omit<CowellOptions, 'times' | 'onState' | 'onProgress'>;
  /** The field of the models' shift over the time of flight (§7). */
  field: ObservationField;
  /** Fit b = C_D A / m (m²/kg) as well, from this start. */
  drag?: { start: number };
  /** Passed to `fit`; its `onStep` returning false ends the fit 'stopped'. */
  fit?: FitOptions;
}

export interface Determined {
  /** E-6's answer, its x the state at `epoch` (x, y, z, vx, vy, vz, GCRF), and b after it where the drag is fitted. */
  fit: Fit;
  /** The same state as a State, and its covariance (36, row-major): `fit`'s, or the state's part of it where the drag is fitted. */
  state: State;
  covariance: number[];
  /** Only where the drag is fitted: b, its formal sigma (m²/kg) and its covariance with each number of the state. */
  drag?: { b: number; sigma: number; cross: number[] };
  /** One per observation: observed less computed at `fit.x`, in the observation's own units (the azimuth's in (-pi, pi]): `fit.residuals`
   *  times each sigma, cut into the observations; NaN of the value's length where `fit.residuals` is empty. No further run is made. */
  residuals: number[][];
  /** Runs of the propagator made: 1 for each `propagateCowell` call, 25 for each `transitionMatrices` call, whatever came of it, and 4 for each `dragSensitivity` call. */
  flights: number;
}

/** The runs a `transitionMatrices` call is counted as: the arc and four displaced runs for each of six components. */
const TRANSITION_RUNS = 25;
/** The runs of a `dragSensitivity` call. */
const DRAG_RUNS = 4;
/** How many numbers a `value` holds, by kind. */
const LENGTH: Record<Observation['kind'], number> = { position: 3, 'azimuth-elevation': 2, range: 1, 'range-rate': 1 };
const TWO_PI = 2 * Math.PI;

const nans = (count: number): number[] => new Array<number>(count).fill(NaN);
const six = (s: State): number[] => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const stateOf = (x: readonly number[]): State => ({ r: { x: x[0], y: x[1], z: x[2] }, v: { x: x[3], y: x[4], z: x[5] } });

/** An angle's difference brought into (-pi, pi]; one already there is returned as it is. */
function wrapped(d: number): number {
  if (d > Math.PI || d <= -Math.PI) {
    d -= TWO_PI * Math.round(d / TWO_PI);
    if (d > Math.PI) d -= TWO_PI;
    else if (d <= -Math.PI) d += TWO_PI;
  }
  return d;
}

/** Whether the call is inside the contract: every check of "What it refuses" that the inputs pass. */
function sound(epoch: Jd2, guess: State, sites: readonly GroundSite[], observations: readonly Observation[], options: DetermineOptions): boolean {
  const { flight, field, drag } = options;
  if (observations.length === 0) return false;
  if (drag && !(Number.isFinite(drag.start) && drag.start > 0 && flight.forces.drag && flight.body.dragArea / flight.body.mass > 0)) return false;
  if (![epoch.a, epoch.b, ...six(guess), field.gm, field.j2, field.radius].every(Number.isFinite)) return false;
  if (!(field.gm > 0)) return false;
  if (!sites.every((s) => [s.lat, s.lon, s.height].every(Number.isFinite))) return false;
  if (flight.thrust !== undefined || flight.backwardGravity === true || flight.stop === 'reentry') return false;
  return observations.every((o) => {
    const position = o.kind === 'position', angles = o.kind === 'azimuth-elevation';
    if (!Number.isFinite(o.t) || o.t < 0) return false;
    if (o.value.length !== LENGTH[o.kind] || o.sigma.length !== o.value.length) return false;
    if (!o.value.every(Number.isFinite) || !o.sigma.every((s) => Number.isFinite(s) && s > 0)) return false;
    if (o.twoWay && (position || angles)) return false;
    return position ? o.site === -1 : Number.isInteger(o.site) && o.site >= 0 && o.site < sites.length;
  });
}

/** The site `g` at the UTC instant `utc`, in GCRF, as "The model" forms it. */
function siteAt(utc: Jd2, g: GroundSite, eop: CowellOptions['eop']): ObservingSite {
  const f = framesAt(utc, eop(utc));
  const { r: R, v: V } = itrfToGcrfState(f, { r: ecefFromGeodetic(g.lat, g.lon, g.height), v: { x: 0, y: 0, z: 0 } });
  const p = { x: f.gcrfToPef[6], y: f.gcrfToPef[7], z: f.gcrfToPef[8] }, w2 = EARTH_ROTATION_RATE * EARTH_ROTATION_RATE;
  const Rp = R.x * p.x + R.y * p.y + R.z * p.z;
  const A = { x: -w2 * (R.x - Rp * p.x), y: -w2 * (R.y - Rp * p.y), z: -w2 * (R.z - Rp * p.z) };
  const toGcrf = matT(f.gcrfToItrf), e = enuBasis(g.lat, g.lon);
  return { r: R, v: V, a: A, east: matVec(toGcrf, e.east), north: matVec(toGcrf, e.north), up: matVec(toGcrf, e.up) };
}

/** The state at `epoch` (UTC) fitted to `observations` from `guess`. */
export function determine(epoch: Jd2, guess: State, sites: GroundSite[], observations: Observation[], options: DetermineOptions): Determined {
  const notCut = (): number[][] => observations.map((o) => nans(o.value.length));
  const start = options.drag ? [...six(guess), options.drag.start] : six(guess), n = start.length;
  if (!sound(epoch, guess, sites, observations, options)) {
    return {
      fit: {
        why: 'input', x: start, covariance: nans(n * n), sigmas: nans(n), residuals: [],
        cost: NaN, condition: NaN, size: NaN, steps: 0, evaluations: 0, partials: 0,
      },
      state: stateOf(nans(6)), covariance: nans(36), ...(options.drag && { drag: { b: NaN, sigma: NaN, cross: nans(6) } }), residuals: notCut(), flights: 0,
    };
  }

  const { flight, field } = options;
  // The distinct times, ascending, and which of them each observation is at.
  const times = [...new Set(observations.map((o) => o.t))].sort((a, b) => a - b);
  const indexOf = new Map(times.map((t, i) => [t, i]));
  const at = observations.map((o) => indexOf.get(o.t)!);
  // The sites at the observations' instants, formed once: they do not hang on the trial state.
  const tai0 = utcToTai(epoch);
  const placed = new Map<string, ObservingSite>();
  const siteOf = observations.map((o, i): ObservingSite | null => {
    if (o.kind === 'position') return null;
    const key = `${at[i]} ${o.site}`;
    let s = placed.get(key);
    if (!s) placed.set(key, (s = siteAt(utcAfter(tai0, o.t), sites[o.site], flight.eop)));
    return s;
  });
  const given: CowellOptions = { ...flight, times, onState: undefined, onProgress: undefined };
  const perCd = flight.body.dragArea / flight.body.mass;

  let flights = 0;
  const model: FitModel = (x, withPartials) => {
    const r0 = { x: x[0], y: x[1], z: x[2] }, v0 = { x: x[3], y: x[4], z: x[5] };
    const cowell = options.drag ? { ...given, body: { ...given.body, cd: x[6] / perCd } } : given;
    let states: State[], matrices: number[][] | null = null, drag: number[][] | null = null;
    if (withPartials) {
      flights += TRANSITION_RUNS;
      const transition = transitionMatrices(r0, v0, epoch, cowell);
      if (!transition) return null;
      states = transition.states;
      matrices = transition.matrices;
      if (options.drag) {
        flights += DRAG_RUNS;
        drag = dragSensitivity(r0, v0, epoch, cowell, options.drag.start / 10);
        if (!drag) return null;
      }
    } else {
      flights += 1;
      states = propagateCowell(r0, v0, epoch, cowell).states;
    }
    if (states.length < times.length) return null;

    const residuals: number[] = [], partials: number[] = [];
    observations.forEach((o, i) => {
      const s = states[at[i]];
      let computed: number[], rows: number[];
      if (o.kind === 'position') {
        computed = [s.r.x, s.r.y, s.r.z];
        rows = [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
      } else {
        const observed = observe(o.kind, o.twoWay, s, siteOf[i]!, field);
        computed = observed.value;
        rows = observed.partials;
      }
      for (let q = 0; q < o.value.length; q++) {
        const sigma = o.sigma[q];
        let d = o.value[q] - computed[q];
        if (o.kind === 'azimuth-elevation' && q === 0) d = wrapped(d);
        residuals.push(d / sigma);
        if (!matrices) continue;
        // The model's row times Phi(t), over sigma.
        const phi = matrices[at[i]];
        for (let j = 0; j < 6; j++) {
          let sum = 0;
          for (let k = 0; k < 6; k++) sum += rows[6 * q + k] * phi[6 * k + j];
          partials.push(sum / sigma);
        }
        if (drag) {
          let sum = 0;
          for (let k = 0; k < 6; k++) sum += rows[6 * q + k] * drag[at[i]][k];
          partials.push(sum / sigma);
        }
      }
    });
    return matrices ? { residuals, partials } : { residuals };
  };

  const result = fit(model, start, options.fit);
  let residuals: number[][];
  if (result.residuals.length === 0) {
    residuals = notCut();
  } else {
    let k = 0;
    residuals = observations.map((o) => o.sigma.map((sigma) => result.residuals[k++] * sigma));
  }
  const state = stateOf(result.x);
  if (!options.drag) return { fit: result, state, covariance: result.covariance.slice(), residuals, flights };
  const at7 = (i: number, j: number) => result.covariance[7 * i + j];
  return {
    fit: result, state, covariance: Array.from({ length: 36 }, (_, m) => at7(Math.floor(m / 6), m % 6)),
    drag: { b: result.x[6], sigma: result.sigmas[6], cross: [0, 1, 2, 3, 4, 5].map((i) => at7(i, 6)) }, residuals, flights,
  };
}
