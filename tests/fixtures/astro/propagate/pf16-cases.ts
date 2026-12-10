/**
 * PF-16's reference trajectories as W-O's propagator is asked to run them (docs/development/plan/S20-WO.md,
 * section 7, Task 1, "The cases"): each level as the core's forces, the fixture's spacecraft as its body, the
 * reference's own constants, the reference's Earth orientation, and the stored hourly times. Shared by
 * tests/astro-propagate-cowell.test.ts and tests/astro-propagate-units.test.ts. Plain data and arithmetic: nothing
 * here calls the propagator, so a reference value never goes through the module under test.
 * Metres, metres per second, seconds, radians; dates in two parts (UTC).
 */
import ties from '../trajectories/orekit-ties.json';
import station from '../trajectories/orekit-station.json';
import sunSynchronous from '../trajectories/orekit-sun-synchronous.json';
import gps from '../trajectories/orekit-gps.json';
import geostationary from '../trajectories/orekit-geostationary.json';
import transfer from '../trajectories/orekit-transfer.json';
import molniya from '../trajectories/orekit-molniya.json';
import type { Jd2 } from '../../../../src/astro/base/time';
import type { State } from '../../../../src/astro/base/frames';
import type { V3 as Vec3 } from '../../../../src/astro/base/geodesy';

export type Level = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
export interface Trajectory {
  name: string; spanDays: number; step: number;
  epoch: { utc: string; utcJd: Jd2 };
  spacecraft: { mass: number; srpArea: number; cr: number; dragArea: number; cd: number };
  atmosphere: { model: string; rho0: number; h0: number; scaleHeight: number };
  levels: Partial<Record<Level, { forces: string; noise: { position: number; velocity: number }; states: number[][] }>>;
}

/** The core's types as the plan writes them (section 7, "The interface"), so that these cases type-check against it. */
export interface Field { degree: number; order: number; withoutJ2?: boolean }
export interface ExponentialDrag { model: 'exponential'; rho0: number; h0: number; scaleHeight: number }
export interface Forces { field: Field; sun: boolean; moon: boolean; radiation: boolean; drag: ExponentialDrag | null }
export interface Body { mass: number; srpArea: number; cr: number; dragArea: number; cd: number }
export interface Constants { gmSun: number; gmMoon: number; radiationPressure: number; referenceDistance: number; sunRadius: number }
export type EopAt = (utc: Jd2) => { dut1: number; xp: number; yp: number };
export interface CowellRun {
  states: State[];
  lifetime: number | null;
  downState: State | null;
  steps: number;
  initialLighting: 'sun' | 'penumbra' | 'umbra';
  shadowEvents: { t: number; kind: 'penumbra-in' | 'umbra-in' | 'umbra-out' | 'penumbra-out' }[];
}

export const ORBITS = [station, sunSynchronous, gps, geostationary, transfer, molniya] as unknown as Trajectory[];
export const orbit = (name: string): Trajectory => {
  const o = ORBITS.find((x) => x.name === name);
  if (!o) throw new Error(`no orbit ${name}`);
  return o;
};

/** The reference's constants (orekit-ties.json, `constants`), passed in for every PF-16 comparison (S20-WO §5, item 3). */
export const REFERENCE_CONSTANTS: Constants = {
  gmSun: ties.constants.sunGm.value,
  gmMoon: ties.constants.moonGm.value,
  radiationPressure: ties.constants.radiation.referencePressure.value,
  referenceDistance: ties.constants.radiation.referenceDistance.value,
  sunRadius: ties.constants.radiation.sunRadius.value,
};

/**
 * The reference's Earth orientation: the 73 hourly values of orekit-ties.json (`frames.instants`), linear between
 * them, and held at the first and the last outside them (a run past the 72nd hour reads the last value).
 */
const INSTANTS = ties.frames.instants;
export const referenceEop: EopAt = (utc) => {
  const t0 = INSTANTS[0].utc;
  const hours = ((utc.a - t0.a) + (utc.b - t0.b)) * 24;
  const k = Math.min(Math.max(Math.floor(hours), 0), INSTANTS.length - 2);
  const u = Math.min(Math.max(hours - k, 0), 1);
  const p = INSTANTS[k], q = INSTANTS[k + 1];
  const lin = (a: number, b: number) => a + u * (b - a);
  return { dut1: lin(p.dut1, q.dut1), xp: lin(p.xp, q.xp), yp: lin(p.yp, q.yp) };
};

/** PF-16's levels as the core's forces (S20-WO §7, the table under "The cases"); F is E with drag, G is D with drag. */
export function levelForces(o: Trajectory, level: Level): Forces {
  const field = level === 'A' ? { degree: 0, order: 0 } : level === 'B' ? { degree: 2, order: 0 } : { degree: 20, order: 20 };
  const third = level === 'D' || level === 'E' || level === 'F' || level === 'G';
  const radiation = level === 'E' || level === 'F';
  const a = o.atmosphere;
  const drag: ExponentialDrag | null = level === 'F' || level === 'G'
    ? { model: 'exponential', rho0: a.rho0, h0: a.h0, scaleHeight: a.scaleHeight } : null;
  return { field, sun: third, moon: third, radiation, drag };
}

export const bodyOf = (o: Trajectory): Body => {
  const s = o.spacecraft;
  return { mass: s.mass, srpArea: s.srpArea, cr: s.cr, dragArea: s.dragArea, cd: s.cd };
};

/** The stored times: 0, 3600, …, the span's end, one for each stored state. */
export const timesOf = (o: Trajectory): number[] => {
  const n = Math.round((o.spanDays * 86400) / o.step);
  return Array.from({ length: n + 1 }, (_, k) => k * o.step);
};

export const statesOf = (o: Trajectory, level: Level): number[][] => {
  const l = o.levels[level];
  if (!l) throw new Error(`${o.name} has no level ${level}`);
  return l.states;
};

export const vec = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const stateOf = (s: number[]): State => ({ r: vec(s[0], s[1], s[2]), v: vec(s[3], s[4], s[5]) });
export const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const norm = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);

/**
 * PF-16-trajectories.md, "The bounds" (rows A to D) and "The integration allowance of the E, F and G rows" (final
 * values): [position m, velocity m/s] at the end of the span.
 */
export const BOUNDS: Record<string, Partial<Record<Level, [number, number]>>> = {
  station: { A: [3.00e-3, 3.00e-6], B: [0.0120, 2.10e-5], C: [0.0123, 2.14e-5], D: [0.0724, 8.74e-5], E: [1.38, 1.57e-3], F: [1.04, 1.18e-3], G: [0.594, 6.75e-4] },
  'sun-synchronous': { A: [3.00e-3, 3.00e-6], B: [0.0631, 6.64e-5], C: [0.0636, 6.69e-5], D: [0.104, 1.06e-4], E: [0.104, 1.07e-4] },
  gps: { A: [3.00e-3, 3.00e-6], B: [4.74e-3, 3.24e-6], C: [4.79e-3, 3.24e-6], D: [5.13, 7.95e-4], E: [5.16, 7.98e-4] },
  geostationary: { A: [3.00e-3, 3.00e-6], B: [4.72e-3, 3.13e-6], C: [4.88e-3, 3.14e-6], D: [12.5, 9.51e-4], E: [18.8, 1.30e-3] },
  transfer: { A: [3.00e-3, 3.00e-6], B: [0.0634, 9.93e-6], C: [0.0637, 9.97e-6], D: [3.83, 5.76e-4], E: [4.37, 6.46e-4], F: [4.89, 7.11e-4], G: [4.23, 6.26e-4] },
  molniya: { A: [3.00e-3, 3.00e-6], B: [5.93e-3, 3.22e-6], C: [5.97e-3, 3.22e-6], D: [1.57, 2.04e-4], E: [1.57, 2.05e-4] },
};
