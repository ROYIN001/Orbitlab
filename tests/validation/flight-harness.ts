/**
 * Flies a reference mission and reads the simulator's numbers off it, for the
 * comparisons with published flight data in `tests/validation/*.test.ts` and
 * `tests/heavy/validation-*.test.ts` (docs/VALIDATION.md).
 *
 * Nothing here decides whether the model is right: this file only builds the
 * mission as it was flown (vehicle, site, payload, orbit, recovery) and
 * samples the resulting trajectory at the times and events the reference
 * gives. The tolerances and the verdicts live in `reference-data.ts` and the
 * tests, so that the instrument and the judgement stay separate.
 */
import { Simulation } from '../../src/physics/simulation';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../../src/physics/defaults';
import { designAscent } from '../../src/physics/ascent-design';
import { designable } from '../../src/config/designed-ascent';
import { orbitById } from '../../src/data/orbits';
import { vehicleById } from '../../src/data/vehicles';
import { defaultDynamics } from '../../src/physics/rigid/config';
import type { GuidanceInputs } from '../../src/physics/guidance';
import type { MissionConfig, OrbitSpec, RecoveryPlan } from '../../src/types';
import type { SimEvent, TelemetrySample } from '../../src/physics/sim/types';

/** The mission as the simulator is asked to fly it. */
export interface SimMission {
  vehicleId: string;
  siteId: string;
  satelliteId: string;
  orbitId: string;
  orbit?: Partial<OrbitSpec>;
  payloadMass: number;
  recoveryPlan?: RecoveryPlan;
  /** A date in a launch window: only the orbit's plane depends on it. */
  launchTime: Date;
  /** the most of its full thrust the first stage was flown at, [s after liftoff, share], straight between the points, where a source gives it for the flight's year */
  firstStageThrust?: readonly (readonly [number, number])[];
}

export type ModelKind = 'pointMass' | 'sixDof';

export interface FlownMission {
  model: ModelKind;
  failed: boolean;
  /** time of the first occurrence of each event key, s */
  eventTime: (key: string) => number | undefined;
  /** time of the first occurrence of an event key strictly after t, s */
  eventTimeAfter: (key: string, t: number) => number | undefined;
  /** every event, in order */
  events: readonly SimEvent[];
  /** linear interpolation of the telemetry at time t, s */
  at: (t: number) => TelemetrySample;
  /** the last sample flown */
  last: TelemetrySample;
}

/** `m` as a mission of the app: the vehicle's own guidance, or, with `designed`, the ascent the app searches for before launch (S20-LV). */
export function missionConfig(m: SimMission, model: ModelKind, designed = false): MissionConfig {
  const cfg: MissionConfig = {
    vehicleId: m.vehicleId, satelliteId: m.satelliteId, siteId: m.siteId,
    orbit: { ...orbitById(m.orbitId), ...m.orbit },
    launchTime: m.launchTime, payloadMassOverride: m.payloadMass,
    guidance: guidanceForVehicle(vehicleById(m.vehicleId), undefined, model, m.payloadMass), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: !!m.recoveryPlan, recoveryPlan: m.recoveryPlan,
    dynamics: { ...defaultDynamics(m.vehicleId), model },
  };
  if (!designed) return cfg;
  const found = designAscent(cfg);
  if (!found.config) throw new Error(`no ascent was found for ${m.vehicleId}: ${found.reason}`);
  return found.config;
}

/** Whether the app searches for this mission's ascent (src/config/designed-ascent.ts). */
export const missionDesignable = (m: SimMission): boolean =>
  designable({ vehicleId: m.vehicleId, satelliteId: m.satelliteId, orbit: { ...orbitById(m.orbitId), ...m.orbit }, guidanceOverrides: {} } as Parameters<typeof designable>[0]);

/** The share a schedule gives at `t`: straight between its points, level before the first and after the last. */
export function shareAt(points: readonly (readonly [number, number])[], t: number): number {
  const next = points.findIndex(([at]) => at > t);
  if (next <= 0) return points[next < 0 ? points.length - 1 : 0][1];
  const [t0, a] = points[next - 1], [t1, b] = points[next];
  return a + (b - a) * (t - t0) / (t1 - t0);
}

/** Holds the first stage of a flight to the thrust its mission was flown at (`firstStageThrust`): the guidance's own throttle where that is lower. The vehicle keeps its data. */
function holdFirstStage(sim: Simulation, points: readonly (readonly [number, number])[]): void {
  const own = sim.guidance.update.bind(sim.guidance);
  sim.guidance.update = (inp: GuidanceInputs) => {
    const cmd = own(inp);
    return inp.isFirstStage ? { ...cmd, throttle: Math.min(cmd.throttle, shareAt(points, inp.t)) } : cmd;
  };
}

/**
 * Flies `m` until the first upper-stage cut-off (the end of the powered ascent
 * a webcast shows) plus `after` seconds, or until `until` seconds of flight.
 */
export function flyMission(m: SimMission, model: ModelKind, opts: { until?: number; after?: number; designed?: boolean } = {}): FlownMission {
  const until = opts.until ?? 1200;
  const after = opts.after ?? 2;
  const sim = new Simulation(missionConfig(m, model, opts.designed), { headless: true });
  if (m.firstStageThrust) holdFirstStage(sim, m.firstStageThrust);
  let secoAt: number | undefined;
  let guard = 0;
  while (!sim.done && !sim.isFailed() && sim.state.t < until && guard++ < 1_000_000) {
    sim.step(sim.suggestedDt());
    if (secoAt === undefined && sim.events.some((e) => e.key === 'evt.seco')) secoAt = sim.state.t;
    if (secoAt !== undefined && sim.state.t >= secoAt + after) break;
  }
  const tel = sim.telemetry.slice();
  const events = sim.events.slice();
  const at = (t: number): TelemetrySample => {
    if (tel.length === 0) throw new Error('no telemetry was recorded');
    if (t <= tel[0].t) return tel[0];
    let lo = 0;
    let hi = tel.length - 1;
    if (t >= tel[hi].t) return tel[hi];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (tel[mid].t <= t) lo = mid; else hi = mid;
    }
    const a = tel[lo];
    const b = tel[hi];
    const f = (t - a.t) / (b.t - a.t);
    const lerp = (x: number, y: number) => x + (y - x) * f;
    return { ...a, t, alt: lerp(a.alt, b.alt), vInertial: lerp(a.vInertial, b.vInertial), vAir: lerp(a.vAir, b.vAir), q: lerp(a.q, b.q), mass: lerp(a.mass, b.mass) };
  };
  return {
    model, failed: sim.isFailed(),
    eventTime: (key) => events.find((e) => e.key === key)?.t,
    eventTimeAfter: (key, t) => events.find((e) => e.key === key && e.t > t)?.t,
    events,
    at, last: tel[tel.length - 1],
  };
}
