/**
 * The cases of OE-8 Task 3 (docs/development/plan/S20-3B-OE8.md, section 8, "The references"), shared by
 * tests/astro-tools-determine.test.ts and the two heavy files tests/heavy/astro-tools-determine-*.test.ts.
 *
 * (a) The app against itself: a truth flown by `propagateCowell`, observations made by `observe` on it. The sites
 * are formed here with the same lines the text gives the module, so the model and the data are the same lines.
 * Nothing here calls `determine`.
 * (b) The reference tool: the observations, the truth and the estimates of orekit-determine.json, as `determine`'s
 * inputs.
 *
 * Metres, metres per second, seconds, radians; dates in two parts (UTC).
 */
import { EGM2008_20 } from '../../../../../src/astro/base/egm2008-20';
import { ECSS_LEVELS } from '../../../../../src/astro/base/activity';
import { EARTH_ROTATION_RATE, framesAt, itrfToGcrfState, type State } from '../../../../../src/astro/base/frames';
import { ecefFromGeodetic, enuBasis, type V3 } from '../../../../../src/astro/base/geodesy';
import { utcToTai, type Jd2 } from '../../../../../src/astro/base/time';
import { propagateCowell, type CowellOptions } from '../../../../../src/astro/propagate/core';
import { utcAfter } from '../../../../../src/astro/propagate/environment';
import { observe, type ObservationField, type ObservationKind, type ObservingSite } from '../../../../../src/astro/tools/observe';
import { REFERENCE_CONSTANTS, bodyOf, levelForces, orbit, referenceEop } from '../../propagate/pf16-cases';
import orekitFixture from './orekit-determine.json';

/** The module's own types, as the text writes them, so that the cases type-check without importing it here. */
export interface GroundSite { lat: number; lon: number; height: number }
export interface Observation { t: number; kind: 'position' | ObservationKind; twoWay: boolean; site: number; value: number[]; sigma: number[] }
export type Flight = Omit<CowellOptions, 'times' | 'onState' | 'onProgress'>;

const deg = Math.PI / 180;
export const SIGMA: Record<Observation['kind'], number> = { 'azimuth-elevation': 1e-4, range: 10, 'range-rate': 0.01, position: 10 };
export const MOVE = [600, -480, 640, 0.36, 0.8, -0.48];
export const DAY = 86400;

// ---- (a)

/** 2026-12-19 00:00 UTC. */
export const START: Jd2 = { a: 2461393.5, b: 0 };
export const EOP = { dut1: 0.07, xp: 1e-6, yp: 1.5e-6 };
export const FIELD: ObservationField = { gm: EGM2008_20.gm, j2: -Math.sqrt(5) * EGM2008_20.c[3], radius: EGM2008_20.radius };
/** Section 7's first and third sites. */
export const SITES: GroundSite[] = [
  { lat: 13.7 * deg, lon: 100.5 * deg, height: 10 },
  { lat: -0.2 * deg, lon: -78.5 * deg, height: 2850 },
];
export const FULL: Flight = {
  forces: { field: { degree: 20, order: 20 }, sun: true, moon: true, radiation: true, drag: { model: 'msis', activity: ECSS_LEVELS.moderate } },
  body: { mass: 1, srpArea: 0.01, cr: 1.3, dragArea: 0.01, cd: 2.2 },
  eop: () => EOP, tolerance: 1e-11, recordShadow: false,
};
export const J2: Flight = {
  forces: { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null },
  body: { mass: 1, srpArea: 0.01, cr: 1.3, dragArea: 0.01, cd: 2.2 },
  eop: () => EOP, tolerance: 1e-11, recordShadow: false,
};

/** The start: 6,778,137 m circular, 51.6 deg, node 0.7 rad, argument of latitude 0.3 rad, GCRF, at START. */
export function startState(): State {
  const a = 6778137, i = 51.6 * deg, node = 0.7, u = 0.3, s = Math.sqrt(FIELD.gm / a);
  const cO = Math.cos(node), sO = Math.sin(node), ci = Math.cos(i), si = Math.sin(i), cu = Math.cos(u), su = Math.sin(u);
  return {
    r: { x: a * (cO * cu - sO * su * ci), y: a * (sO * cu + cO * su * ci), z: a * su * si },
    v: { x: s * (-cO * su - sO * cu * ci), y: s * (-sO * su + cO * cu * ci), z: s * cu * si },
  };
}

const mT = (m: readonly number[], p: V3): V3 => ({
  x: m[0] * p.x + m[3] * p.y + m[6] * p.z, y: m[1] * p.x + m[4] * p.y + m[7] * p.z, z: m[2] * p.x + m[5] * p.y + m[8] * p.z,
});

/** The site at t seconds after `epoch`, as section 8's "The model" forms it. */
export function siteAt(epoch: Jd2, t: number, g: GroundSite, eop: Flight['eop']): ObservingSite {
  const utc = utcAfter(utcToTai(epoch), t);
  const f = framesAt(utc, eop(utc));
  const { r: R, v: V } = itrfToGcrfState(f, { r: ecefFromGeodetic(g.lat, g.lon, g.height), v: { x: 0, y: 0, z: 0 } });
  const p = { x: f.gcrfToPef[6], y: f.gcrfToPef[7], z: f.gcrfToPef[8] }, w = EARTH_ROTATION_RATE;
  const Rp = R.x * p.x + R.y * p.y + R.z * p.z;
  const A = { x: -w * w * (R.x - Rp * p.x), y: -w * w * (R.y - Rp * p.y), z: -w * w * (R.z - Rp * p.z) };
  const e = enuBasis(g.lat, g.lon);
  return { r: R, v: V, a: A, east: mT(f.gcrfToItrf, e.east), north: mT(f.gcrfToItrf, e.north), up: mT(f.gcrfToItrf, e.up) };
}

/** The geometric elevation at the instant: no time of flight. */
function elevation(s: State, site: ObservingSite): number {
  const d = { x: s.r.x - site.r.x, y: s.r.y - site.r.y, z: s.r.z - site.r.z };
  const u = d.x * site.up.x + d.y * site.up.y + d.z * site.up.z;
  return Math.asin(u / Math.hypot(d.x, d.y, d.z));
}

export interface DataSet { name: string; kinds: [ObservationKind, boolean][]; sites: number[]; positions: boolean }
const ANGLES: [ObservationKind, boolean] = ['azimuth-elevation', false];
const RANGE: [ObservationKind, boolean] = ['range', false], RATE: [ObservationKind, boolean] = ['range-rate', false];
const RANGE2: [ObservationKind, boolean] = ['range', true], RATE2: [ObservationKind, boolean] = ['range-rate', true];
const ground = (name: string, kinds: [ObservationKind, boolean][]): DataSet[] => [
  { name: `${name} from one site`, kinds, sites: [0], positions: false },
  { name: `${name} from two sites`, kinds, sites: [0, 1], positions: false },
];
export const POSITIONS: DataSet = { name: 'positions', kinds: [], sites: [], positions: true };
/** D1's data sets: each of angles, range, range rate, both, two-way both, all three, from one site and from two, and positions. */
export const D1_SETS: DataSet[] = [
  ...ground('angles', [ANGLES]), ...ground('range', [RANGE]), ...ground('range rate', [RATE]),
  ...ground('range and range rate', [RANGE, RATE]), ...ground('two-way range and range rate', [RANGE2, RATE2]),
  ...ground('all three', [ANGLES, RANGE, RATE]), POSITIONS,
];
/** D2's: angles, range and range rate, all three, two-way range and range rate, each from one site and from two, and positions. */
export const D2_SETS: DataSet[] = D1_SETS.filter((s) => !/^(range|range rate) from/.test(s.name));
export const setNamed = (name: string): DataSet => {
  const s = D1_SETS.find((x) => x.name === name);
  if (!s) throw new Error(`no data set ${name}`);
  return s;
};

const firstFlights = new Map<Flight, State[]>();
/** The truth from START, every 60 s over two days: the first flight, which only chooses the instants. */
function firstFlight(flight: Flight): State[] {
  let states = firstFlights.get(flight);
  if (!states) {
    const s0 = startState();
    const times = Array.from({ length: 2 * DAY / 60 + 1 }, (_, k) => 60 * k);
    states = propagateCowell(s0.r, s0.v, START, { ...flight, times }).states;
    if (states.length !== times.length) throw new Error('the first flight did not reach two days');
    firstFlights.set(flight, states);
  }
  return states;
}

export interface Made {
  /** The instant fitted at, UTC: the first observation's. */
  epoch: Jd2;
  /** The truth at `epoch`. */
  truth: State;
  /** With no noise; `t` from `epoch`. */
  observations: Observation[];
  guess: State;
}

/**
 * A data set of (a): ground observations every 60 s while over 5 deg geometrically from a site of the set, over the
 * day from the first such instant (or, `firstPass`, the first site's observations until its first gap over 20 minutes);
 * positions every 600 s from 00:00 over the day. The truth flown again from the first observation's instant at the
 * observations' own times makes the values.
 */
export function makeSet(set: DataSet, flight: Flight, firstPass = false): Made {
  const first = firstFlight(flight);
  const at: { t: number; site: number }[] = [];
  if (set.positions) {
    for (let t = 0; t < DAY; t += 600) at.push({ t, site: -1 });
  } else {
    let start = -1, last = -1;
    for (let k = 0; k < first.length; k++) {
      const t = 60 * k;
      if (start >= 0 && t >= start + DAY) break;
      for (const i of set.sites) {
        if (elevation(first[k], siteAt(START, t, SITES[i], flight.eop)) > 5 * deg) {
          if (firstPass && last >= 0 && t - last > 1200) break;
          if (start < 0) start = t;
          at.push({ t, site: i });
          last = t;
        }
      }
      if (firstPass && last >= 0 && t - last > 1200) break;
    }
  }
  const t0 = at[0].t;
  const epoch = utcAfter(utcToTai(START), t0);
  const truth = first[t0 / 60];
  const times = [...new Set(at.map((a) => a.t - t0))];
  const states = propagateCowell(truth.r, truth.v, epoch, { ...flight, times }).states;
  if (states.length !== times.length) throw new Error('the second flight did not reach its last instant');
  const observations: Observation[] = [];
  for (const a of at) {
    const t = a.t - t0, s = states[times.indexOf(t)];
    if (a.site < 0) {
      observations.push({ t, kind: 'position', twoWay: false, site: -1, value: [s.r.x, s.r.y, s.r.z], sigma: [10, 10, 10] });
      continue;
    }
    const site = siteAt(epoch, t, SITES[a.site], flight.eop);
    for (const [kind, twoWay] of set.kinds) {
      const value = observe(kind, twoWay, s, site, FIELD).value;
      observations.push({ t, kind, twoWay, site: a.site, value, sigma: value.map(() => SIGMA[kind]) });
    }
  }
  return { epoch, truth, observations, guess: moved(truth) };
}

export const moved = (s: State): State => ({
  r: { x: s.r.x + MOVE[0], y: s.r.y + MOVE[1], z: s.r.z + MOVE[2] },
  v: { x: s.v.x + MOVE[3], y: s.v.y + MOVE[4], z: s.v.z + MOVE[5] },
});

/** A seeded uniform (mulberry32) and Gaussian (Box-Muller) draw. */
export function gaussian(seed: number): () => number {
  let a = seed >>> 0, spare = NaN;
  const uniform = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => {
    if (!Number.isNaN(spare)) { const s = spare; spare = NaN; return s; }
    let u = 0;
    while (u === 0) u = uniform();
    const v = uniform(), m = Math.sqrt(-2 * Math.log(u));
    spare = m * Math.sin(2 * Math.PI * v);
    return m * Math.cos(2 * Math.PI * v);
  };
}

/** The observations with noise of their sigmas added. */
export const noisy = (obs: Observation[], draw: () => number): Observation[] =>
  obs.map((o) => ({ ...o, value: o.value.map((x, k) => x + o.sigma[k] * draw()) }));

// ---- measures

export const six = (s: State): number[] => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
export const errorOf = (x: number[], truth: State): number[] => six(truth).map((y, i) => x[i] - y);
export const distances = (e: number[]): [number, number] => [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[3], e[4], e[5])];

/** e^T P^-1 e by a Cholesky factor of P (36, row-major); NaN where P is not positive definite. */
export function mahalanobis(e: number[], P: number[]): number {
  const L = new Array<number>(36).fill(0);
  for (let i = 0; i < 6; i++) for (let j = 0; j <= i; j++) {
    let s = P[6 * i + j];
    for (let k = 0; k < j; k++) s -= L[6 * i + k] * L[6 * j + k];
    if (i === j) { if (!(s > 0)) return NaN; L[6 * i + i] = Math.sqrt(s); } else L[6 * i + j] = s / L[6 * j + j];
  }
  let q = 0;
  const y = new Array<number>(6);
  for (let i = 0; i < 6; i++) {
    let s = e[i];
    for (let k = 0; k < i; k++) s -= L[6 * i + k] * y[k];
    y[i] = s / L[6 * i + i];
    q += y[i] * y[i];
  }
  return q;
}

// ---- (b)

interface OrekitMeasurement { t: number; site: number; kind: Observation['kind']; twoWay: boolean; value: number[] }
interface OrekitEstimate { set: string; draw: number; state: number[]; covariance: number[]; iterations: number; evaluations: number }
export interface Orekit {
  meta: { start: { utcJd: Jd2 }; sites: { site: string; latitude: number; longitude: number; height: number }[]; guess: { move: number[] };
    noise: { sigma: Record<Observation['kind'], number>; draws: number }; counts: { measurements: number; instants: number; estimates: number } };
  field: ObservationField;
  truth: { seconds: number[]; states: number[][] };
  measurements: OrekitMeasurement[];
  draws: number[][][];
  sets: { name: string; epoch: number; members: number[] }[];
  estimates: OrekitEstimate[];
}
export const OREKIT = orekitFixture as unknown as Orekit;
export const OREKIT_SETS = OREKIT.sets.map((s) => s.name);
export const OREKIT_SITES: GroundSite[] = OREKIT.meta.sites.map((s) => ({ lat: s.latitude * deg, lon: s.longitude * deg, height: s.height }));
const station = orbit('station');
/** PF-16's level D for the station orbit, as the propagator's options (the reference's flight of the truth). */
export const LEVEL_D: Flight = { forces: levelForces(station, 'D'), body: bodyOf(station), constants: REFERENCE_CONSTANTS, eop: referenceEop };

const stateOf = (y: number[]): State => ({ r: { x: y[0], y: y[1], z: y[2] }, v: { x: y[3], y: y[4], z: y[5] } });
/** The covariance, all 36, from the stored upper triangle. */
export function fullCovariance(upper: number[]): number[] {
  const c = new Array<number>(36);
  let k = 0;
  for (let i = 0; i < 6; i++) for (let j = i; j < 6; j++) { c[6 * i + j] = upper[k]; c[6 * j + i] = upper[k]; k++; }
  return c;
}

export interface OrekitCase extends Made { estimate: { state: number[]; covariance: number[]; sigmas: number[] } }
/** One data set and draw (0: no noise) of (b), as `determine`'s inputs, with the reference's truth and estimate. */
export function orekitCase(name: string, draw: number): OrekitCase {
  const set = OREKIT.sets.find((s) => s.name === name);
  const e = OREKIT.estimates.find((x) => x.set === name && x.draw === draw);
  if (!set || !e) throw new Error(`no estimate of ${name}, draw ${draw}`);
  const y = OREKIT.truth.states[OREKIT.truth.seconds.indexOf(set.epoch)];
  const truth = stateOf(y);
  const observations = set.members.map((j): Observation => {
    const m = OREKIT.measurements[j];
    const value = draw === 0 ? m.value : OREKIT.draws[draw - 1][j];
    return { t: m.t - set.epoch, kind: m.kind, twoWay: m.twoWay, site: m.site, value: [...value], sigma: value.map(() => OREKIT.meta.noise.sigma[m.kind]) };
  });
  const covariance = fullCovariance(e.covariance);
  return {
    epoch: utcAfter(utcToTai(OREKIT.meta.start.utcJd), set.epoch), truth, observations, guess: moved(truth),
    estimate: { state: e.state, covariance, sigmas: [0, 1, 2, 3, 4, 5].map((i) => Math.sqrt(covariance[7 * i])) },
  };
}
