/**
 * Auto-tuning of the pitch-over kick angle and the turn's rate limit by running
 * the ascent headlessly for a grid of candidates and keeping the one that
 * reaches the parking orbit with the largest remaining delta-v while respecting
 * the max-Q limit.
 */
import type { GuidanceParams, MissionConfig } from '../types';
import { Simulation } from './simulation';
import { orbitResiduals, LONGEST_MISSION, insertionFloor, ORBIT_INSERTION_FLOOR } from './mission';
import type { OrbitMiss } from './mission';
import { elementsFromState, wrapPi } from './orbital';
import { DEG } from './constants';
import { kickDurationFor, pointMassGuidance } from './defaults';
import { missionVehicle, payloadVehicle } from '../data/vehicles';
import { missionSatellite } from '../data/satellites';

export interface TuneResult {
  /**
   * The two swept parameters *as they were flown*. When the caller's
   * configuration is not `guidanceResolved`, the vehicle's own
   * `guidanceDefaults` may replace a candidate that still sits at the library
   * default, so these are the resolved values and not necessarily the ones the
   * search asked for — writing them back into the caller's guidance therefore
   * reproduces exactly the trajectory that was measured.
   */
  kickAngle: number;
  maxTurnRate: number;
  /** every guidance parameter the measured flight used */
  guidance: GuidanceParams;
  success: boolean;
  dvRemaining: number;
  maxQ: number;
  minAltitudeClosedLoop: number;
  tInsertion: number;
  reason: string;
  /**
   * How the insertion orbit missed the plan, empty when it did not.
   *
   * Numbers, not prose: `orbitResiduals` no longer builds English sentences
   * (review follow-up), and a tuning diagnostic has no business being the one
   * caller that still needs them.
   */
  residual: OrbitMiss[];
  /** set by `autotune` when the candidate was flown to completion */
  missionOnTarget?: boolean;
  missionMisses?: OrbitMiss[];
  /** terminal state of the completion flight when it did not reach the target */
  missionEndStatus?: string;
}

export interface AutotuneOutcome {
  best: TuneResult | null;
  results: TuneResult[];
}

export function runAscent(cfg: MissionConfig, kickAngle: number, maxTurnRate = cfg.guidance.maxTurnRate, maxTime = 2400): TuneResult {
  // Build the configuration exactly the way the caller's own flight will be
  // built — in particular, keep `guidanceResolved` as the caller has it — so
  // that the tuner measures the trajectory that this candidate will actually
  // fly. Forcing `guidanceResolved: true` here used to measure a candidate
  // (say kick 2.5°) that the flown mission then replaced with the vehicle
  // default, because the value-based merge in `applyVehicleGuidanceDefaults`
  // cannot tell "the operator chose 2.5" from "nobody touched 2.5".
  // `TuneResult` reports the resolved values, so writing them back into the
  // caller's guidance reproduces the measured flight.
  const kickDuration = kickDurationFor(cfg.guidance, kickAngle);
  const c: MissionConfig = {
    ...cfg,
    guidance: { ...cfg.guidance, kickAngle, kickDuration, maxTurnRate },
    failure: { ...cfg.failure },
  };
  const sim = new Simulation(c, { headless: true, equations: false, stackOnly: true });
  const flown = sim.cfg.guidance;
  let minAltCL = Infinity;
  let maxAlt = 0;
  let guard = 0;
  const stepBudget = cfg.dynamics?.model === 'sixDof' ? Math.ceil((maxTime + 10) / 0.01) + 1000 : 200000;
  while (sim.state.t < maxTime && guard++ < stepBudget) {
    const dt = sim.suggestedDt();
    sim.step(dt);
    const s = sim.state;
    maxAlt = Math.max(maxAlt, s.altitude);
    // a dip: falling back below 80 km after having been above 120 km
    if (s.status !== 'orbit' && maxAlt > 120e3) minAltCL = Math.min(minAltCL, s.altitude);
    if (s.status === 'failed' || s.status === 'orbit') break;
    if (sim.events.some((e) => e.key === 'evt.parkingOrbit')) break;
  }
  // The engine that made the parking orbit is still tailing off, and the cut-off
  // was timed on the orbit that tail-off leaves: that is the orbit to judge.
  for (let n = 0; n < 1000 && sim.state.status !== 'failed' && sim.vehicle.inTransient(sim.state.t); n++) sim.step(sim.suggestedDt());
  const s = sim.state;
  const parking = sim.events.find((e) => e.key === 'evt.parkingOrbit');
  const reached = !!parking && s.status !== 'failed';
  const dv = parking ? Number(parking.params?.dv ?? 0) : 0;
  const lastFail = [...sim.events].reverse().find((e) => e.severity === 'fail' || e.severity === 'warn');
  // A parking orbit is not the mission (audit item B16). `runAscent` stops at
  // `evt.parkingOrbit` for speed, so what it can still check for free is the
  // orbit it stopped in: an insertion that is nowhere near the plan is not a
  // candidate worth ranking, whatever happens downstream. `residual` is
  // reported so a near miss is visible instead of being scored as a clean
  // success, and `autotuneToTarget` below flies the survivors to completion.
  //
  // C01: what the insertion is held to is what the flight is meant to leave. A
  // flight whose cut-off command did not pass (`OrbitSpec.backupCutoff`,
  // Vostok-1) is aimed at the orbit planned (`OrbitSpec.aim`, 168 × 230 km)
  // and burns on past it by design; `evt.parkingOrbit` comes after the
  // backup's cut-off, so it is held to the orbit it was flown into, the
  // mission's own (168 × 314 km). Against the aim every candidate that flew
  // the over-burn read 'insertion', and only the lofted ones that never
  // reached the cut-off command, ending at 228 km, passed. And an orbit
  // measured on its extremes (`OrbitSpec.extremes`) is read on them
  // (`judgedElements`), not on the conic of the cut-off's instant, 18 km
  // under the extreme apogee at 63° N. Every other flight: the plan's
  // insertion orbit and the conic, as before.
  const overrun = !!sim.cfg.orbit.backupCutoff;
  const insPe = overrun ? sim.plan.target.perigee : sim.plan.insertionAltitude;
  const insAp = overrun ? sim.plan.target.apogee : sim.plan.insertionApoapsis;
  const el = sim.cfg.orbit.extremes && s.status !== 'failed' ? sim.burns.judgedElements(s.elements) : s.elements;
  const res = orbitResiduals(sim.plan.target, el);
  const planned = orbitResiduals(
    sim.plan.target,
    { periapsisAlt: insPe, apoapsisAlt: insAp, i: sim.plan.ascentInclination, raan: 0, e: 0 },
  );
  // The ascent is judged against the orbit the PLAN asked it to reach, not
  // against the mission's final orbit: a parking orbit is supposed to differ
  // from a geostationary transfer.
  const insertionOk = Math.abs(el.periapsisAlt - insPe) < Math.max(20e3, 0.1 * insPe)
    && Math.abs(el.apoapsisAlt - insAp) < Math.max(30e3, 0.15 * insAp);
  let reason = reached ? 'ok' : `${s.note}:${lastFail?.key ?? ''}`;
  if (reached && s.maxQ.value > sim.vehicleSpec.maxQ) reason = 'maxQ';
  else if (reached && minAltCL < 80e3) reason = 'dip';
  else if (reached && !insertionOk) reason = 'insertion';
  return {
    kickAngle: flown.kickAngle, maxTurnRate: flown.maxTurnRate, guidance: flown,
    success: reached && reason === 'ok', dvRemaining: dv, maxQ: s.maxQ.value,
    minAltitudeClosedLoop: minAltCL, tInsertion: parking ? parking.t : -1, reason,
    residual: planned.onTarget ? res.misses : [],
  };
}

/**
 * Fly a tuning candidate to completion and report whether the MISSION — not the
 * ascent — succeeded.
 *
 * `runAscent` breaks at `evt.parkingOrbit`, so nothing after insertion can
 * influence the parameter choice: an unreachable transfer, a stage that cannot
 * restart, a burn that never completes and an off-target final orbit are all
 * invisible to it (audit item B16). This is the second, cheap scoring pass the
 * audit asks for, with the TIME BUDGET it also asks for — a stalled candidate
 * never reaches a terminal state, so "fly to completion" on its own hangs.
 */
export function flyToTarget(
  cfg: MissionConfig, guidance: GuidanceParams, maxTime = 6 * 3600,
  maxSteps = cfg.dynamics?.model === 'sixDof' ? Math.ceil((maxTime + 10) / 0.01) + 1000 : 300000,
): { onTarget: boolean; misses: OrbitMiss[]; endStatus: string | null; t: number; onOrbit: boolean; corrected: boolean; nodeShiftDeg: number } {
  const sim = new Simulation({ ...cfg, guidance, guidanceResolved: true, failure: { ...cfg.failure } }, { headless: true, equations: false, stackOnly: true });
  let guard = 0;
  while (!sim.done && sim.state.t < maxTime && guard++ < maxSteps) sim.step(sim.suggestedDt());
  const hit = sim.events.find((e) => e.key === 'evt.targetOrbit');
  const res = orbitResiduals(sim.plan.target, sim.state.elements, true);
  // A candidate can also fail by never getting far enough to have a residual at
  // all (it broke up, or it is still climbing at the horizon). That used to be
  // reported as a fabricated `ended <status>` entry in the residual list, which
  // made a terminal state look like an orbital parameter; it is its own field.
  return {
    onTarget: !!hit,
    misses: hit ? [] : res.misses,
    endStatus: hit ? null : sim.state.status,
    t: hit ? hit.t : -1,
    // on its target but for the node, which is the launch time's: by the orbit the flight itself was judged on
    onOrbit: !!hit || offByNodeOnly(sim),
    // its ascent was to end on the target and did not: it took a correction after the cut-off, by whatever could still light
    corrected: sim.plan.burns.length > 0 && sim.plan.burns.every((b) => b.id.startsWith('physical-')),
    // the flown node against the one the launch time was to give
    nodeShiftDeg: wrapPi(sim.state.elements.raan - sim.plan.raanExpected) / DEG,
  };
}

/** The flight ended on its target but for the node, by the orbit it was itself judged on. */
function offByNodeOnly(sim: Simulation): boolean {
  const off = sim.events.find((e) => e.key === 'evt.offTargetOrbit')?.params;
  return !!off && orbitResiduals({ ...sim.plan.target, raan: null },
    { periapsisAlt: Number(off.peJudgedM), apoapsisAlt: Number(off.apJudgedM), i: Number(off.incJudgedRad), raan: 0, e: 0 }).onTarget;
}

export const DEFAULT_KICKS = [1.5, 2.5, 4, 6, 9, 12, 18, 26];
export const DEFAULT_RATES = [0.3, 0.45, 0.6, 0.8];

export interface TuneProgress { phase: 'ascent' | 'mission'; completed: number; total: number }

export function autotune(cfg: MissionConfig, candidates?: number[], rates?: number[], onProgress?: (progress: TuneProgress) => void): AutotuneOutcome {
  const results: TuneResult[] = [];
  const rigid = cfg.dynamics?.model === 'sixDof';
  // A designed ascent's stored turn is that of its own pitch-over, and that candidate alone flies it: on it every other one would come out alike.
  const asDesigned = cfg, { kickAngle: ownKick, maxTurnRate: ownRate } = cfg.guidance;
  if (cfg.guidance.design?.turnPitch) {
    const { turnPitch: _, ...design } = cfg.guidance.design;
    cfg = { ...cfg, guidance: { ...cfg.guidance, design } };
  }
  // A small local search is explicit for the expensive coupled model. Every
  // candidate and final verification still flies the selected physics model.
  candidates ??= rigid ? [...new Set([0.8, 1, 1.2].map(f => Math.max(0.1, Math.min(45, cfg.guidance.kickAngle * f))))] : DEFAULT_KICKS;
  rates ??= rigid ? [cfg.guidance.maxTurnRate] : DEFAULT_RATES;
  const total = rates.length * candidates.length;
  onProgress?.({ phase: 'ascent', completed: 0, total });
  for (const rate of rates) for (const k of candidates) {
    results.push(runAscent(k === ownKick && rate === ownRate ? asDesigned : cfg, k, rate));
    onProgress?.({ phase: 'ascent', completed: results.length, total });
  }
  const ok = results.filter((r) => r.success);
  let best: TuneResult | null = null;
  if (ok.length > 0) {
    // Second pass (audit item B16): fly the best few survivors to completion and
    // prefer one that actually reaches the TARGET orbit. Ranked by remaining
    // delta-v first so the pass is spent on the candidates most likely to win,
    // and capped at five flights so a tuning click stays affordable.
    const ranked = [...ok].sort((a, b) => b.dvRemaining - a.dvRemaining);
    const finalists = ranked.slice(0, rigid ? 2 : 5);
    for (const [index, r] of finalists.entries()) {
      const m = flyToTarget(cfg, r.guidance);
      r.missionOnTarget = m.onTarget;
      r.missionMisses = m.misses;
      if (m.endStatus !== null) r.missionEndStatus = m.endStatus;
      onProgress?.({ phase: 'mission', completed: index + 1, total: finalists.length });
      if (rigid && m.onTarget) break;
    }
    const complete = ranked.filter((r) => r.missionOnTarget);
    best = complete.length > 0 ? complete[0] : ranked[0];
  } else {
    // Nothing passed the ascent screen. The screen stands in for "worth flying
    // to the end", and when every candidate fails it only for inserting away
    // from the plan it has nothing left to say: a weak upper stage that arcs
    // over its target and makes the orbit with the later burns is exactly that
    // case. Fly the best of them to the end, as the second pass above does for
    // survivors, and let the mission decide.
    const offPlan = results.filter((r) => r.reason === 'insertion')
      .sort((a, b) => b.dvRemaining - a.dvRemaining).slice(0, rigid ? 2 : 5);
    for (const [index, r] of offPlan.entries()) {
      const m = flyToTarget(cfg, r.guidance);
      r.missionOnTarget = m.onTarget;
      r.missionMisses = m.misses;
      if (m.endStatus !== null) r.missionEndStatus = m.endStatus;
      onProgress?.({ phase: 'mission', completed: index + 1, total: offPlan.length });
      if (m.onTarget) { best = r; break; }
    }
    // otherwise prefer the candidate that got closest (highest remaining dv, then lowest maxQ)
    const partial = results.filter((r) => r.reason === 'maxQ' || r.reason === 'dip' || r.reason === 'insertion');
    if (!best && partial.length > 0) best = partial.reduce((a, b) => (b.dvRemaining > a.dvRemaining ? b : a));
  }
  return { best, results };
}

// ---------------------------------------------------------------------------
// The insertion probe
// ---------------------------------------------------------------------------

/**
 * How long the insertion probe flies before giving up, s.
 *
 * The question it asks is answered by the insertion clock and nothing later:
 * the slowest class in the fleet — a launcher whose orbit is made by a kick
 * stage below 0.15 g — is held to T+1900 s by the fleet gate's own
 * `insertionLimit`, and every accepted row in the matrix is in an orbit well
 * inside that. The horizon is the same 2400 s `runAscent` uses, which leaves
 * 500 s of headroom over the slowest accepted insertion and still bounds the
 * cost at a few thousand integration steps.
 */
export const INSERTION_PROBE_HORIZON = 2400;

/**
 * How long the probe follows the correction after a cut-off with no burn to come, s: three revolutions of a low orbit, for two corrections
 * that each wait for their point. So long at the most too for the payload's first burn to be set, which takes a minute or so.
 */
const CORRECTION_HORIZON = 16200;

export interface InsertionProbe {
  /**
   * The flight was still flying at the horizon: not destroyed, not suborbital,
   * not out of propellant short of an orbit, not left by its crew.
   *
   * This — rather than a threshold on the perigee — is what the probe answers,
   * and the difference is deliberate. A perigee threshold asks a question with
   * a knife edge in it (Proton-M/Briz-M's own accepted rows insert through
   * 135 km on their way to 500 km, five kilometres under a 140 km line, and
   * they are perfectly good missions), while "was the vehicle lost trying?" has
   * no edge: every flight in the fleet matrix is either comfortably flying at
   * T+2400 s or has already ended in `evt.vehicleLost`, `evt.outOfPropellant`
   * or `evt.insertionAbandoned` by then.
   */
  reachesOrbit: boolean;
  /** first moment the stack held a bound orbit above the insertion floor, s (−1 if never) */
  tInsertion: number;
  /** the best perigee it ever held on a bound orbit after the ascent, m */
  bestPerigee: number;
  /** apoapsis at that moment, m */
  apoapsis: number;
  /** the event the flight ended on, '' when it was still flying at the horizon; the stack's own last, unless the probe was asked for the `whole` flight */
  endedWith: string;
  /**
   * The launcher's ideal Δv left where the probe stopped (`deltaVRemaining`
   * of what is still attached; the spacecraft's own propulsion not counted),
   * m/s. Read after the flight, so it changes nothing about it. Roadmap D03's
   * computed ratings (src/design/ratings.ts) hold it against the burns the
   * plan still asks for after the insertion: a GTO mission reaches its
   * parking orbit long before it can be said to reach GTO.
   */
  dvLeft: number;
  /**
   * The flight's own word on its orbit where it was over by the time the probe
   * stopped, as a direct insertion is at its cut-off or after its correction: the mission's
   * (`evt.targetOrbit`) or not (`evt.offTargetOrbit`). null while burns follow.
   * The node is left out: it is the launch time's, and the verdict names it.
   */
  onTarget: boolean | null;
  /**
   * Where nothing in the rocket lights again and the payload has an engine of
   * its own: what the rocket leaves it with. null for any other mission.
   */
  handover: Handover | null;
}

/** The orbit a rocket leaves its payload in when the payload's own engine flies the rest, and that engine's first burn. */
export interface Handover {
  /** the orbit's lowest and highest points as the flight judges an orbit (`judgedElements`), m */
  perigee: number;
  apogee: number;
  /**
   * The first burn, if it is aimed at a height in the field and not split into
   * passes: how long one may last, s, and whether a burn is planned after it
   * (`ahead`: the trim of the highest point, before the lowest is lifted) or it
   * is all there is to do. When its time is up the sequencer makes it again, a
   * few times (src/config/own-engine.ts). null for a burn that it takes up
   * again on the next revolution.
   */
  trim: { longest: number; ahead: boolean } | null;
}

/**
 * Fly the ascent and the insertion headlessly and report whether the stack gets
 * into orbit at all.
 *
 * The pre-flight verdict is otherwise derived from data and the mission plan,
 * deliberately and for good reasons — a full mission costs tens of milliseconds
 * and `runAscent` is not a sound oracle for "will this mission succeed",
 * because it stops at the parking orbit. This is the one question where that
 * objection does not apply, because stopping at the parking orbit is exactly
 * what is being asked: *is there a parking orbit?*
 *
 * It exists because no static budget can answer it. The plan can say how much
 * ideal Δv the ascent stages are short of the orbit they are aimed at
 * (`MissionPlan.ascentMakeUp`) and how far a kick stage sinks making that up
 * (`kickStageSink`), and for a stack that carries a kick stage those two
 * numbers decide the mission — but the first is built on a fleet-wide loss
 * allowance with a ±500 m/s spread and the second is CUBIC in it. Measured
 * across the fleet, that arithmetic called Angara-A5/Briz-M with 4.7 t to a
 * transfer orbit beyond capability (a sink of 293 km from a 250 km insertion
 * height, on the Δv of the time: docs/VALIDATION.md, F20), and it reaches a parking orbit and delivers 264 × 35 738 km, because its losses run well below the allowance. A verdict cannot
 * ship a rule that is wrong about a mission the project's own acceptance suite flies.
 *
 * So the probe flies it. The flight is headless, deterministic, capped at
 * `INSERTION_PROBE_HORIZON`, stops the moment the answer is yes, and costs
 * 0.1 to 0.5 s. Where the plan has no burn after the insertion it flies on
 * through the correction that the cut-off may get (`Simulation.finishAscent`),
 * and says whether the mission's own orbit came of it (`onTarget`).
 * Where the payload's own engine flies the burns it flies on until the first of
 * them is set, and says from which orbit (`handover`).
 *
 * Failure injection is deliberately disarmed: the probe asks whether the STACK
 * can reach orbit, and an armed failure is reported by the verdict separately
 * and on purpose.
 *
 * `whole`: fly on what the stack lets go of too, for a caller that names the
 * event the flight ended with, which may be a spent stage coming down in its
 * last step. Every number is the same without, for two thirds of the time.
 */
export function probeInsertion(cfg: MissionConfig, horizon = INSERTION_PROBE_HORIZON, whole = false): InsertionProbe {
  const sim = new Simulation({ ...cfg, failure: { mode: 'none', time: 0, stage: 0 } }, { headless: true, equations: false, stackOnly: !whole });
  // a plan that means to cut off lower is there within the 3 km its cut-off allows
  const own = insertionFloor(sim.plan), floor = own < ORBIT_INSERTION_FLOOR ? own - 3e3 : own;
  let best = -Infinity;
  let apoapsis = 0;
  let tInsertion = -1;
  let guard = 0, seen = 0, aborted = false;
  const stepBudget = cfg.dynamics?.model === 'sixDof' ? Math.ceil((horizon + 10) / 0.01) + 1000 : 200000;
  const finishes = payloadFinishes(sim);
  // By the plan as it is before the launch. Where the cut-off leaves a mission without a burn far enough off, the flight has planned
  // new ones by the insertion, and whether they bring it to its orbit is what the check is asked.
  const planned = sim.plan.burns.length > 0;
  let burnsFollow = false, handover: Handover | null = null;
  while (!sim.done && sim.state.t < (tInsertion < 0 ? horizon : tInsertion + CORRECTION_HORIZON) && guard++ < stepBudget) {
    sim.step(sim.suggestedDt());
    if (tInsertion >= 0) {
      // left to fly: the correction after a cut-off that nothing follows, or the way to the payload's first burn
      if (finishes) handover ??= handoverNow(sim);
      if (burnsFollow && handover) break;
      continue;
    }
    const el = sim.state.elements;
    // Only once the powered ascent is over: an osculating perigee during the
    // ascent means nothing (it is a thousand kilometres inside the Earth for
    // the whole first stage) and a lofted trajectory crosses the floor on the
    // way up without being in any orbit at all.
    if (sim.state.status === 'ascent' || sim.state.status === 'prelaunch') continue;
    if (!(el.e < 1)) continue;
    if (el.periapsisAlt > best) {
      best = el.periapsisAlt;
      apoapsis = el.apoapsisAlt;
    }
    if (tInsertion < 0 && el.periapsisAlt >= floor) {
      tInsertion = sim.state.t;
      // The answer is yes, and nothing later can change it. Where the plan has no burn after the cut-off, the correction
      // that `Simulation.finishAscent` flies then says whether the mission's orbit comes of it. And where the payload's own
      // engine flies the burns, the orbit that it starts from is the one it is left in, a little later.
      burnsFollow = planned && sim.plan.burns.some((b) => !b.done);
      if (finishes) handover = handoverNow(sim);
      if (burnsFollow && (!finishes || handover)) break;
    }
    // a crew that has left its rocket on the way up is in no orbit, and its descent takes longer to fly than the ascent
    for (; seen < sim.events.length; seen++) aborted ||= sim.events[seen].key === 'evt.abort';
    if (aborted) break;
  }
  const last = sim.events[sim.events.length - 1];
  return {
    reachesOrbit: sim.state.status !== 'failed' && !aborted,
    tInsertion,
    bestPerigee: isFinite(best) ? best : -Infinity,
    apoapsis,
    endedWith: aborted ? 'evt.abort' : sim.state.status === 'failed' && last ? last.key : '',
    dvLeft: sim.vehicle.deltaVRemaining(),
    onTarget: sim.events.some((e) => e.key === 'evt.targetOrbit') || (sim.events.some((e) => e.key === 'evt.offTargetOrbit') ? offByNodeOnly(sim) : null),
    handover,
  };
}

/** Whether nothing in the rocket lights again after the ascent and the payload's own engine flies what is left. */
function payloadFinishes(sim: Simulation): boolean {
  const stages = sim.vehicle.stages, launcher = stages.filter((st) => !st.spec.isSpacecraft);
  return launcher.length < stages.length && !sim.plan.weakFinalStage && !launcher[launcher.length - 1]?.spec.restartable;
}

/** `InsertionProbe.handover`, at the moment when the payload's first burn is set; null before. */
function handoverNow(sim: Simulation): Handover | null {
  const burn = sim.state.status === 'coast' && sim.vehicle.active?.spec.isSpacecraft ? sim.state.currentBurn : null;
  if (!burn) return null;
  const aimed = burn.physicalApoapsis !== undefined || burn.physicalObjective !== undefined;
  const orbit = sim.burns.judgedElements(elementsFromState(sim.state.r, sim.state.v));
  return {
    perigee: orbit.periapsisAlt, apogee: orbit.apoapsisAlt,
    trim: aimed && burn.maxDuration !== undefined ? { longest: burn.maxDuration, ahead: sim.plan.burns.some((b) => !b.done && b !== burn) } : null,
  };
}

/**
 * The probe a page's verdict takes of a mission, whatever model the mission
 * flies in: as a point mass, because a rigid flight is seconds of CPU work on
 * the page's own thread, and on the point mass's guidance. A configuration
 * resolved for a rigid flight carries the rigid body's kick, and Angara-A5's,
 * twice the point mass's, had every payload above 1.3 t read as beyond the
 * rocket. On its own guidance each model reaches the same insertions across
 * the fleet (docs/SIXDOF-ACCEPTANCE.md). `whole` as for `probeInsertion`.
 */
export function probeForVerdict(cfg: MissionConfig, whole = false): InsertionProbe {
  return probeInsertion(asPointMass(cfg), undefined, whole);
}

/** `cfg` flown as a point mass, on the point mass's guidance (`pointMassGuidance`). */
export function asPointMass(cfg: MissionConfig): MissionConfig {
  const satellite = missionSatellite(cfg);
  const guidance = cfg.dynamics?.model !== 'sixDof' || !cfg.guidanceResolved ? cfg.guidance
    : pointMassGuidance(cfg.guidance, payloadVehicle(missionVehicle(cfg), satellite), cfg.payloadMassOverride ?? satellite.mass);
  return { ...cfg, guidance, dynamics: { ...(cfg.dynamics ?? { wind: 'calm', seed: 20260919 }), model: 'pointMass' } };
}

/**
 * Whether the mission as it is set, its faults and errors apart, ends off its
 * target for more than the hour of its launch: flown to its end as a point
 * mass, a second or so. A flight to geostationary orbit ends one to three days
 * after its launch, not within the tuner's six hours.
 */
export function missesTarget(cfg: MissionConfig): boolean {
  const flown = asPointMass({ ...cfg, failure: { ...cfg.failure, mode: 'none' } });
  const end = flyToTarget({ ...flown, dynamics: { model: 'pointMass', wind: 'calm', seed: cfg.dynamics?.seed ?? 0 } }, flown.guidance, LONGEST_MISSION);
  return !end.onTarget && !(end.misses.length > 0 && end.misses.every((m) => m.param === 'raan'));
}
