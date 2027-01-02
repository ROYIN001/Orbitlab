/**
 * The orbital sequence after the ascent: scheduling, igniting, steering and
 * completing each planned burn, re-planning from the orbit actually achieved,
 * and the end of the mission.
 */
import { flightMath as Math } from '../../astro/base/flight-math';
import { MU_EARTH, R_EARTH, DEG, RAD } from '../constants';
import { Vec3, sub, scale, dot, cross, norm, normalize, angleBetween, addScaled, v3 } from '../vec3';
import { atmosphere } from '../atmosphere';
import { nextApsis, physicalApsides, propagateCoast, shootApsisVelocity, shootAltitude } from '../rigid/orbit-prediction';
import { OrbitalElements, elementsFromState, timeToArgumentOfLatitude, timeToApoapsis, timeToPeriapsis, planeNormal, visViva } from '../orbital';
import { desiredVelocity, planeNormalThrough } from '../guidance';
import { BurnPlan, replanBurns, orbitResiduals, apsisTolerance, ORBIT_INSERTION_FLOOR, INCLINATION_TOLERANCE } from '../mission';
import type { Simulation } from '../simulation';
import { TAILOFF_SPAN, engineTailoffS, type StageState } from '../vehicle';
import { BURN_IGNITION_ALIGNMENT, BURN_PREORIENT_TIME, MAX_REPLANS, RIGID_BURN_IGNITION_ALIGNMENT } from './constants';

/** Longest a six-DOF burn waits for its attitude, s. */
const MAX_ALIGNMENT_S = 1800;
/** The share of its attitude gas a turn may use when it has the time to go slowly, and at the most (`fuelAwareCoastRates`). */
const EASY_SHARE = 0.25, FULL_SHARE = 0.8;
/** A slow turn's time over its angle at its rate, and the time it takes to settle, s. */
const TURN_MARGIN = 1.5, TURN_SETTLE_S = 120;
/** A burn whose attitude is within this of the path at its ignition is along the path; a stage short of gas follows its path up to so long before it, s. */
const ALONG_PATH = 2 * DEG, ALONG_PATH_LEAD_S = 20;
/** A stage off its path comes back to it in the time to its burn over this. One a few minutes from its burn and far ahead turns back for it, at the cost of some gas, to be there. */
const CATCH_UP = 3;
/**
 * On an orbit that lies below this altogether the end of an insertion does not wait a revolution for the apoapsis just passed, m, where its burn takes no longer
 * than this, s: one that had to begin half of itself before the apoapsis would then have begun no further from it than the burn made now.
 */
const NO_WAIT_BELOW = 200e3, NO_WAIT_LONGEST_S = 300;
/** The most eccentric orbit whose burns still go to the node a plane change needs. */
const NODE_START_MAX_E = 0.02;
/** The cosine of the widest angle between the apoapsis of a nearly round orbit and the node its plane change is moved to. */
const NODE_BY_APOAPSIS = Math.cos(30 * DEG);
/** Most corrections a six-DOF mission flies to bring its physical apsides into the band at the end. */
const MAX_FINAL_CORRECTIONS = 2;
/** The longest arc of its revolution that an aimed correction burns through in one go, and the time it gets over what it should need. */
const AIMED_ARC = 0.2, AIMED_MARGIN = 1.2;
/**
 * How many passes of a satellite's own engine count towards a plane change left over. Each one costs perigee, and a long turn is given up
 * half way. Flown on 77 missions to low orbits under their sites' lowest inclination: of the 27 that needed up to ten passes 6 arrive and
 * 7 end lower than without the try, of the 50 that needed more 2 arrive and 36 end lower.
 */
const OWN_ENGINE_PASSES = 10;

/** A burn sized by shooting in the flight's field and flown as a fixed impulse along the velocity (six-DOF, and the point mass from plan S20-WL's group (c)). */
const physicalTarget = (b: BurnPlan): boolean => b.physicalApoapsis !== undefined || b.physicalObjective !== undefined;

/** How fast the velocity turns on a coast, rad/s. */
const pathSwing = (o: { r: Vec3; v: Vec3 }): Vec3 => scale(cross(o.r, o.v), MU_EARTH / (norm(o.r) ** 3 * dot(o.v, o.v)));

export class BurnSequencer {
  private lastBurnDv = Infinity;
  /** the smallest Δv-to-go the current burn has reached, m/s */
  private minBurnDv = Infinity;
  /** the current burn has lit (the attitude-alignment gate has been passed once) */
  burnIgnited = false;
  /** when it was first seen lit, s */
  private litAt = NaN;
  /** How long the current burn may wait for its attitude (six-DOF), s. */
  alignmentAllowanceS = BURN_PREORIENT_TIME;
  /** How long before the scheduled burn the stack turns to its attitude, s, the fastest it goes there, and the fastest off its path's own swing until then, rad/s (`planTurn`). */
  preorientS = BURN_PREORIENT_TIME;
  private turnRate = Infinity;
  private pathRate = Infinity;
  /** the stage that is to fly the burn scheduled, which may still sit on a spent one */
  private burnStage: StageState | null = null;
  rigidBurnForecast: { burn: BurnPlan; time: number; context: string; r: Vec3; v: Vec3 } | null = null;
  rigidTransfer: { burn: BurnPlan; context: string; direction: Vec3; requiredDv: number; deliveredDv: number } | null = null;
  /**
   * An aimed burn (`physicalObjective`): the impulse the shot in the field asks for at
   * the extreme it is centred on, and the velocity direction there. It is
   * flown along that one inertial direction, as a finite burn centred on an
   * impulse point is, so the attitude holds still through it: Curie, which
   * steers on its thrusters alone, ran out of gas following the turning
   * velocity through a five-minute burn and put its perigee at 63 km.
   */
  rigidAim: { burn: BurnPlan; direction: Vec3; requiredDv: number } | null = null;
  rigidScheduledContext: string | null = null;
  rigidCoastIntervened = false;
  rigidApexCorrections = 0;
  /** a trim of the physical apex had no solution on an orbit this round: the plan goes on without one */
  apexAdrift = false;
  /** a plane change flown at the top of an orbit this round got nowhere twice, away from the nodes: the rest of it goes to one */
  planeToNode = false;
  finalCorrections = 0;
  /** the burn in flight raises the perigee of an ellipse whose plane was right when it began: it pushes along the path (`perigeeRaise`) */
  private alongPath = false;
  /** such a burn lost its stage on the way: the satellite's engine, which goes on with it, pushes along the path as well */
  private takenOver = false;
  /** a circle came out of round about the right mean height, for which a correction of the mean does nothing: the corrections started over, aimed at the point that misses first */
  private outOfRound = false;
  /** How many times `apexOf` has asked the field for a raise burn's apex in this flight. */
  apexAsks = 0;
  /** `apexOf` asks the field at every call, as before K2's Q (`Simulation`'s option `apexEveryStep`). */
  apexEveryStep = false;
  /** Per burn, the apex `apexOf` last asked of the field and the conic's apoapsis then, m. */
  private readonly apexKept = new WeakMap<BurnPlan, { apex: number; conic: number }>();
  replans = 0;
  /** smallest apsis residual any replan has seen, m (progress detector) */
  lastResidual = Infinity;
  /** consecutive replans that did not improve the residual */
  stalledReplans = 0;

  constructor(readonly sim: Simulation) {}

  /** Longest single orbital burn before splitting it across perigee/apogee passes, s. */
  maxBurnDurationFor(burn: BurnPlan, el: OrbitalElements): number {
    const period = isFinite(el.period) ? el.period : 5400;
    if (burn.kind === 'raiseApoapsis') return Math.min(900, Math.max(300, 0.1 * period));
    return Math.min(3600, Math.max(400, 0.12 * period));
  }

  // ------------------------------------------------------------ orbital burns
  /**
   * What a scheduled six-DOF burn was planned for: the configuration, the
   * stage and its engines, any failure, the operator's mode. Not the attitude
   * gas: a reservoir that runs dry drops out of the configuration without
   * changing the orbit or the stage that burns, and re-planning on it read the
   * osculating apoapsis of the moment — Soyuz-2.1b's Fregat, empty on its
   * coast to a circularisation, saw 583 km on an orbit whose apex was 600 km
   * and added an 8 m/s trim a revolution later.
   */
  rigidOrbitContext(): string {
    const configuration = (this.sim.state.rigid?.configurationId ?? '').split('|').filter((part) => !part.endsWith('.rcs')).join('|');
    return `${configuration}/${this.sim.vehicle.activeIndex}/${this.sim.vehicle.active?.engineFraction ?? 0}/${this.sim.failures.failureApplied}/${this.sim.rigidRuntime?.command.mode}`;
  }

  rigidForecastAt(burn: BurnPlan, time: number): { r: Vec3; v: Vec3 } | null {
    const context = this.rigidOrbitContext(), cached = this.rigidBurnForecast;
    if (cached?.burn === burn && cached.time === time && cached.context === context) return cached;
    const predicted = propagateCoast(this.sim.earth, this.sim.state, this.sim.state.t, Math.max(0, time - this.sim.state.t), { forecast: true });
    this.rigidBurnForecast = predicted ? { ...predicted, burn, time, context } : null;
    return predicted;
  }

  /**
   * The orbit a mission is judged on, in both models (M-LAUNCH-031, "11 ก"):
   * the lowest and highest altitude of the next revolution in the flight's
   * field (`physicalApsides`). The osculating apsides of one instant swing
   * several kilometres round the orbit, and Vulcan to a 500 km circle in wind
   * shear read 511 × 489 km on an orbit whose physical apex its last burn had
   * just put at 500 km. Since plan S20-WL's group (c) the point mass flies its
   * coasts in the field too (the parked re-baseline's 73bf55e, under J2, found
   * its conic at the cut-off 10–18 km off on 8 of 13 sampled low-orbit rows,
   * against the orbit they were really in). Judged, like `el`, on the state the
   * engine's tail-off still leaves behind: at a cut-off that is metres per
   * second, and Falcon 9's circularisation read 500 × 452 km without it.
   * (C01: Vostok cut off at 63° N reads 168 × 297 km on the conic of that
   * instant in an orbit whose extremes are 168 × 315 km.)
   */
  judgedElements(el: OrbitalElements): OrbitalElements {
    if (!(el.e < 1) || el.periapsisAlt < 120e3) return el;
    return this.extremesOf(el);
  }

  /**
   * `el` with its apsides replaced by the lowest and highest altitude of the
   * next revolution in the flight's field from the present state (or `from`,
   * the one the vehicle knows), the engine's tail-off counted
   * (`physicalApsides`); `el` itself when no revolution can be flown.
   */
  extremesOf(el: OrbitalElements, from: { r: Vec3; v: Vec3; dir: Vec3 } = this.sim.state): OrbitalElements {
    const s = this.sim.state;
    const tail = this.sim.vehicle.tailoffDeltaV(s.t, atmosphere(Math.max(0, this.sim.earth.height(s.t, s.r))).p, s.mass);
    const apsides = physicalApsides(this.sim.earth, { r: from.r, v: tail > 0 ? addScaled(from.v, from.dir, tail) : from.v }, s.t, { forecast: true });
    return apsides ? { ...el, ...apsides } : el;
  }

  /**
   * The apoapsis a raise burn is cut off on. The burn that puts a transfer's
   * apogee on the mission's (geostationary transfer, Molniya, Tundra) is cut
   * off on the apex the orbit will really reach in the flight's field, as it
   * is judged (`judgedElements`), once the conic is within 5 % of it (plan
   * S20-WL, group (c), from the parked re-baseline's e028158): from near the
   * perigee the conic read up to 180 km off that apex under J2 there (Ariane 64
   * to a geostationary transfer: 35 720 km on the conic, 35 540 km flown).
   * Every other raise: the conic of `el`.
   *
   * The apex is asked of the field when it can matter (W-L, Task 3, "Then", item 2, K2's Q): per burn, the apex of
   * the last ask and the conic's apoapsis at that ask are kept, and the field is asked again only once the conic's
   * apoapsis has moved from the kept one by at least half the distance from the kept apex to `line`, the apex the
   * caller compares with (the goal and its tolerance); between asks the kept apex is returned, moved by the conic's
   * change since. `apexEveryStep` asks at every call, as before.
   */
  apexOf(el: OrbitalElements, b: BurnPlan, line: number): number {
    const target = this.sim.plan.target;
    if (b.targetApoapsis !== target.apogee || !(target.apogee - target.perigee > 50e3) || !(el.e < 1)
      || Math.abs(el.apoapsisAlt - target.apogee) > 0.05 * target.apogee) return el.apoapsisAlt;
    const kept = this.apexEveryStep ? undefined : this.apexKept.get(b);
    if (kept && Math.abs(el.apoapsisAlt - kept.conic) < 0.5 * Math.abs(line - kept.apex)) return kept.apex + (el.apoapsisAlt - kept.conic);
    const s = this.sim.state;
    const tail = this.sim.vehicle.tailoffDeltaV(s.t, atmosphere(Math.max(0, this.sim.earth.height(s.t, s.r))).p, s.mass);
    this.apexAsks++;
    const asked = nextApsis(this.sim.earth, { r: s.r, v: tail > 0 ? addScaled(s.v, s.dir, tail) : s.v }, s.t, 'apoapsis', { includeInitial: true, forecast: true });
    const apex = asked ? asked.radiusM - R_EARTH : el.apoapsisAlt;
    this.apexKept.set(b, { apex, conic: el.apoapsisAlt });
    return apex;
  }

  failRigidOrbitPrediction(): void {
    const s = this.sim.state;
    this.sim.event('evt.burnPredictionUnavailable', 'warn');
    for (const burn of this.sim.plan.burns) burn.done = true;
    this.sim.pending = this.sim.pending.filter(action => action.label !== 'burnStart');
    this.rigidBurnForecast = null; this.rigidTransfer = null; this.rigidAim = null;
    s.currentBurn = null; s.nextBurnTime = -1; s.burnDvRemaining = 0; s.burnPlaneNormal = null;
    s.thrust = 0; s.throttle = 0; s.coreThrottle = 0; s.boosterThrottle = 0;
    if (this.sim.vehicle.active) this.sim.vehicle.cutoffStage(this.sim.vehicle.active, s.t);
    const el = elementsFromState(s.r, s.v);
    if (el.e < 1 && el.periapsisAlt > 120e3) this.reachTargetOrbit(el, false);
    else this.sim.failSuborbital();
  }

  /** `state` is the vehicle's at the flight time `t`. */
  physicalApexShot(burn: BurnPlan, state: { r: Vec3; v: Vec3 }, t: number) {
    const speed = norm(state.v);
    const width = Math.max(30, Math.min(1500, 2 * burn.dvEstimate + 20));
    return shootApsisVelocity(this.sim.earth, state, t, state.v, R_EARTH + burn.physicalApoapsis!, 'apoapsis', {
      minSpeedMS: Math.max(1, speed - width), maxSpeedMS: speed + width, forecast: true,
    });
  }

  /** `state` is the vehicle's at the flight time `t`. */
  physicalObjectiveShot(burn: BurnPlan, state: { r: Vec3; v: Vec3 }, t: number) {
    const speed = norm(state.v);
    const width = Math.max(30, Math.min(1500, 2 * burn.dvEstimate + 20));
    return shootAltitude(this.sim.earth, state, t, state.v, burn.physicalObjective!.measure, burn.physicalObjective!.altitudeM, {
      minSpeedMS: Math.max(1, speed - width), maxSpeedMS: speed + width, forecast: true,
    });
  }

  /**
   * Six-DOF, a mission about to end: the correction its physical apsides need
   * when they miss the band (`judgedElements`) and only the apsides do — the
   * conic planner, looking at the osculating ellipse of the instant, can see
   * nothing left to fly. Vulcan in wind shear ended 500.2 × 489.2 km for a
   * 500 km circle: its last perigee trim fell inside the conic deadband at the
   * apex, where the osculating periapsis read 11 km higher than the lowest
   * altitude the stage would actually reach. The perigee is corrected at the
   * physical apex, the apex at the physical perigee; at most
   * MAX_FINAL_CORRECTIONS of them.
   */
  finalPhysicalCorrection(el: OrbitalElements): BurnPlan | null {
    if (this.finalCorrections >= MAX_FINAL_CORRECTIONS) return null;
    const judged = this.judgedElements(el);
    if (judged === el) return null;
    const target = this.sim.plan.target, res = orbitResiduals(target, judged, this.sim.raanWasReachable());
    if (res.onTarget || res.misses.some((m) => m.param !== 'perigee' && m.param !== 'apogee')) return null;
    this.finalCorrections++;
    const perigeeMiss = res.misses.some((m) => m.param === 'perigee');
    // A circular target is aimed at its middle: an orbit in the field rises and
    // falls by kilometres whatever the speed, and only the mean of its lowest and
    // highest point can always be put on the target. With the mean there already and the
    // orbit out of round (`outOfRound`), the point that misses is taken half way back into
    // the band first, and the mean after it. An ellipse no longer than both bands together counts as a circle here: a round
    // orbit at its mean height is on it, while its perigee as the lowest height has no solution where the top of the orbit is no higher.
    const circular = Math.abs(target.apogee - target.perigee) <= 2 * apsisTolerance(target.perigee), inside = circular ? 0.5 * apsisTolerance(target.apogee) : 0;
    const physicalObjective = circular && !(this.outOfRound && this.finalCorrections === 1) ? { measure: 'mean' as const, altitudeM: (target.apogee + target.perigee) / 2 }
      : perigeeMiss ? { measure: 'lowest' as const, altitudeM: target.perigee - inside } : { measure: 'highest' as const, altitudeM: target.apogee + inside };
    const rA = R_EARTH + judged.apoapsisAlt, rP = R_EARTH + judged.periapsisAlt;
    const correction: BurnPlan = perigeeMiss
      ? { id: `physical-perigee-${this.finalCorrections}`, kind: 'shapeAtApoapsis', atU: 0, targetPeriapsis: target.perigee,
        physicalObjective, missed: res.misses, done: false,
        dvEstimate: Math.max(10, 1.2 * Math.abs(visViva(rA, (rA + R_EARTH + target.perigee) / 2) - visViva(rA, (rA + rP) / 2))) }
      : { id: `physical-apogee-${this.finalCorrections}`, kind: 'raiseApoapsis', atU: 'asap', targetApoapsis: target.apogee,
        physicalObjective, missed: res.misses, done: false,
        dvEstimate: Math.max(10, 1.2 * Math.abs(visViva(rP, (rP + R_EARTH + target.apogee) / 2) - visViva(rP, (rA + rP) / 2))) };
    this.sim.plan.burns.push(correction);
    return correction;
  }

  /** Whether the plan holds nothing but corrections of the orbit the ascent ended on: a direct insertion, off by what the field does to it. */
  private trimsInsertion(): boolean {
    return this.sim.plan.burns.every((b) => b.physicalObjective !== undefined && b.id.startsWith('physical-'));
  }

  /**
   * Such a correction flown at once, s from now to its middle, where that puts the orbit on the target as well: an engine that has
   * just shut down a few kilometres short goes on for a moment, it does not wait a revolution for the best point. Null where only the
   * extreme will do, and for a correction against the flight, which the stack has to turn around for.
   */
  private atOnce(burn: BurnPlan, el: OrbitalElements, stage: StageState): number | null {
    const s = this.sim.state, arc = AIMED_ARC * (isFinite(el.period) ? el.period : 5400);
    // a second from now, or from the separation that is still to come (Vega-C lets its third stage go 38 s after the cut-off)
    const parting = this.sim.pending.find((p) => p.label === 'stageSep'), lead = Math.max(1, parting ? parting.t - s.t + 1 : 1);
    let dv = 0, middle = lead;
    // the shot sizes the burn, and the burn's length says where its middle lies
    for (let pass = 0; pass < 2; pass++) {
      const length = this.sim.vehicle.burnTimeFor(dv, true, stage.index);
      if (!(length < arc)) return null;
      middle = lead + length / 2;
      const at = propagateCoast(this.sim.earth, s, s.t, middle, { forecast: true }), shot = at && this.physicalObjectiveShot(burn, at, s.t + middle);
      if (!at || !shot || shot.speedMS <= norm(at.v)) return null;
      dv = shot.speedMS - norm(at.v);
      const after = physicalApsides(this.sim.earth, { r: at.r, v: scale(normalize(at.v), shot.speedMS) }, s.t + middle, { forecast: true });
      if (!after || !orbitResiduals(this.sim.plan.target, { ...el, ...after }, this.sim.raanWasReachable()).onTarget) return null;
    }
    return middle;
  }

  /**
   * Six-DOF: whether a shaping burn can be flown as one aimed impulse along
   * the velocity (`physicalObjective`): the last burn to a circular target,
   * with no plane change left to fly, which a burn along the velocity would
   * not make, and short enough for one pass: Long March 2D's satellite raises
   * its own perigee on a 22 N engine over hours of passes, which an aimed
   * impulse cannot model.
   */
  private aimableShape(burn: BurnPlan, el: OrbitalElements, stage: StageState): boolean {
    const target = this.sim.plan.target;
    return burn.kind === 'shapeAtApoapsis'
      && Math.abs(target.apogee - target.perigee) < 1e3 && Math.abs(target.inclination - el.i) < 0.5 * INCLINATION_TOLERANCE
      && this.sim.plan.burns.filter((b) => !b.done).length === 1
      && this.sim.vehicle.burnTimeFor(burn.dvEstimate, true, stage.index) < 0.8 * this.maxBurnDurationFor(burn, el);
  }

  /** Whether `burn` trims the physical apex ahead of a burn still to be flown: with no solution for it the plan can go on without. */
  private trimBeforeAnother(burn: BurnPlan): boolean {
    return burn.physicalApoapsis !== undefined && this.sim.plan.burns.some((b) => !b.done && b !== burn);
  }

  private leaveOutTrim(burn: BurnPlan): void {
    burn.done = true;
    this.apexAdrift = true;
  }

  /**
   * The stage that was flying an aimed burn has run dry or gone: the one that goes on has the rest of it to fly, not the whole again.
   * (Ariane 5G with the crew ship to 7,000 km had 139 m/s to go when the payload's own engine took over and flew 1,019: the top ended
   * 3,300 km too high.) So has a stage that the operator gives back after steering it by hand. Its engine lights once it points the way.
   */
  handOver(burn: BurnPlan): void {
    if (this.rigidAim?.burn === burn && this.rigidTransfer?.burn === burn) {
      this.rigidAim = { ...this.rigidAim, requiredDv: Math.max(0, this.rigidAim.requiredDv - this.rigidTransfer.deliveredDv) };
    }
    this.rigidTransfer = null; this.burnIgnited = false;
  }

  prepareRigidTransfer(burn: BurnPlan): boolean {
    const s = this.sim.state, aim = this.rigidAim;
    if (burn.physicalObjective && aim?.burn === burn) {
      this.rigidTransfer = { burn, context: this.rigidOrbitContext(), direction: aim.direction, requiredDv: aim.requiredDv, deliveredDv: 0 };
      s.burnDvRemaining = aim.requiredDv;
      return true;
    }
    const shot = burn.physicalObjective ? this.physicalObjectiveShot(burn, s, s.t) : this.physicalApexShot(burn, s, s.t);
    if (!shot && this.trimBeforeAnother(burn)) {
      // the same trim, whose solution was lost on the way to its ignition
      this.leaveOutTrim(burn);
      if (this.sim.vehicle.active) this.sim.vehicle.cutoffStage(this.sim.vehicle.active, s.t);
      s.currentBurn = null; s.burnPlaneNormal = null;
      s.status = 'coast'; s.note = 'coast';
      this.scheduleNextBurn(elementsFromState(s.r, s.v));
      return false;
    }
    if (!shot) { this.failRigidOrbitPrediction(); return false; }
    const dv = shot.speedMS - norm(s.v);
    burn.lowering = dv < 0;
    this.rigidTransfer = { burn, context: this.rigidOrbitContext(), direction: scale(normalize(s.v), dv < 0 ? -1 : 1),
      requiredDv: Math.abs(dv), deliveredDv: 0 };
    s.burnDvRemaining = Math.abs(dv);
    return true;
  }

  scheduleNextBurn(el: OrbitalElements): void {
    const s = this.sim.state;
    // A stage that has just been shut down is still tailing off. Planning now
    // would propagate the state from before its last impulse and size the burn
    // for a stage that may be about to leave, so wait the second or so it
    // takes and plan from the orbit it actually leaves behind.
    const tailing = this.sim.vehicle.active;
    if (tailing && this.sim.vehicle.coreTailingOff(tailing, s.t)) {
      if (!this.sim.pending.some((p) => p.label === 'burnPlan')) {
        this.sim.schedule(tailing.cutoffTime + TAILOFF_SPAN * engineTailoffS(tailing.spec.engine), 'burnPlan', () => {
          const now = this.sim.state;
          if (now.status === 'coast' && !this.sim.isFailed()) this.scheduleNextBurn(elementsFromState(now.r, now.v));
        });
      }
      return;
    }
    let burn = this.sim.plan.burns.find((b) => !b.done) ?? this.finalPhysicalCorrection(el) ?? undefined;
    if (!burn) {
      this.reachTargetOrbit(el);
      return;
    }
    // The mission may already be over. The planner's tolerance is deliberately a
    // little tighter than the acceptance band, so a residual can be inside the
    // band and still look worth a burn — and flying it costs a revolution (ten
    // and a half hours at a geostationary transfer) for an orbit that was
    // already the one that was asked for.
    if (orbitResiduals(this.sim.plan.target, this.judgedElements(el), this.sim.raanWasReachable()).onTarget) {
      for (const b of this.sim.plan.burns) b.done = true;
      this.reachTargetOrbit(el);
      return;
    }
    // ensure a stage with propellant is available (stage to the next one if needed)
    let stage = this.sim.vehicle.active;
    if (stage && (stage.burnedOut || stage.engineFraction <= 0 || !this.sim.vehicle.activeHasPropellant() || (!stage.spec.restartable && stage.ignited))) {
      if (this.sim.vehicle.stages.some((st) => st.index > stage!.index && st.engineFraction > 0)) {
        const next = this.sim.vehicle.stages[stage.index + 1];
        if (next.engineFraction <= 0) {
          // its engine is lost before it ever lit: it goes too, once the one under it has
          if (stage.attached && !this.parting()) this.sim.staging.stageTo(next.index, false);
          this.planAfterParting();
          return;
        }
        if (next.spec.isSpacecraft) {
          if (!s.payloadSeparated) this.sim.staging.separatePayload(false);
        } else if (stage.attached) {
          this.sim.staging.stageTo(stage.index + 1, false);
        }
        stage = next;
      } else {
        this.sim.event('evt.noStagesLeft', 'warn');
        this.finishBurnIncomplete();
        return;
      }
    }
    if (!stage) {
      this.finishBurnIncomplete();
      return;
    }
    this.rigidBurnForecast = null;
    this.rigidTransfer = null;
    this.rigidAim = null;
    // A frozen osculating ellipse can overestimate the physical apex by
    // kilometres. Never circularize below a perigee that has not been reached.
    // First raise the actual ballistic apex with a bounded physical impulse.
    let physicalApex: ReturnType<typeof nextApsis> = null;
    if (burn.kind !== 'raiseApoapsis' && !this.apexAdrift && el.e < 1 && el.periapsisAlt > 120e3) {
      physicalApex = nextApsis(this.sim.earth, s, s.t, 'apoapsis', { includeInitial: true, forecast: true });
      if (!physicalApex) { this.failRigidOrbitPrediction(); return; }
      const perigee = burn.targetPeriapsis ?? this.sim.plan.target.perigee, apogee = this.sim.plan.target.apogee;
      const apex = physicalApex.radiusM - R_EARTH;
      // Too high as well: a coast flown in the field can arrive tens of kilometres
      // above the conic apoapsis the ascent cut off on (Electron into a 600 km
      // sun-synchronous orbit: 598 km at cut-off, 617 km when it got there;
      // Soyuz-2.1b's Fregat with 4 t from Plesetsk: 597 km and 617.6 km), and
      // a circularisation flown there leaves the apex where it is. "Too
      // high" is above the target's apogee — the height a burn at the apoapsis
      // is meant to be flown at — not above its perigee, which on a transfer
      // orbit the apex rightly is by 35 000 km — and only when no later burn
      // of the plan brings the apoapsis down anyway (Vulcan's 856 × 137 km
      // insertion raises its perigee at the apex first, then lowers the apex).
      // The high side uses the planner's band, 80 % of the one the orbit is
      // judged on: a circularisation flown a few kilometres high still ends
      // inside it (Soyuz's crewed spacecraft to the 420 km station orbit,
      // physical apex 426.6 km), and a lowering burn costs a revolution.
      const lowersLater = this.sim.plan.burns.slice(this.sim.plan.burns.indexOf(burn) + 1)
        .some((b) => !b.done && b.kind === 'raiseApoapsis');
      const tooHigh = !lowersLater && apex > apogee + 0.8 * apsisTolerance(apogee);
      // The apex comes down at the perigee, with the stage turned retrograde.
      // When it is outside the band the orbit is judged on, and the shaping
      // burn is the last one and one aimed impulse can fly it (`aimableShape`),
      // the shaping burn goes first, at the apex the stage already points
      // along, aimed at the target perigee as the lowest altitude of the next
      // revolution; `finalPhysicalCorrection`, which flies for an orbit
      // outside that band, then brings the apex down: one turn, and none
      // back. Lowering first turned the stage retrograde and back for the
      // shaping burn: Soyuz-2.1b's Fregat spent its last 30 kg of attitude gas
      // on the two turns and could not align for the circularisation
      // (`evt.burnAlignmentTimeout`), after waiting a revolution for a perigee
      // that had gone by 236 s before its cut-off. Electron to the same orbit
      // reaches it 39–45 minutes sooner this way. An apex inside the band is
      // still lowered first, so that the aimed circularisation after it
      // centres the orbit: circularised first, it stays where it came out,
      // and Soyuz-2.1b to 500 km ended 500.0 × 508.7 km instead of
      // 498.4 × 501.5 km.
      if (tooHigh && apex > apogee + apsisTolerance(apogee) && this.aimableShape(burn, el, stage)) {
        burn.physicalObjective = { measure: 'lowest', altitudeM: perigee };
      } else if (apex < perigee - 0.5 * apsisTolerance(perigee) || tooHigh) {
        if (this.rigidApexCorrections >= 3) { this.failRigidOrbitPrediction(); return; }
        this.rigidApexCorrections++;
        // The shooting bracket is sized on the estimate: the vis-viva change
        // at the periapsis that moves this apex to the target.
        const rp = R_EARTH + el.periapsisAlt;
        const dv = Math.abs(visViva(rp, (rp + R_EARTH + apogee) / 2) - visViva(rp, (rp + physicalApex.radiusM) / 2));
        const correction: BurnPlan = { id: `physical-apex-${this.rigidApexCorrections}`, kind: 'raiseApoapsis', atU: 'asap',
          targetApoapsis: apogee, physicalApoapsis: apogee, dvEstimate: Math.max(10, 1.2 * dv), done: false };
        this.sim.plan.burns.splice(this.sim.plan.burns.indexOf(burn), 0, correction);
        burn = correction;
      }
    }
    // The last shaping burn to a circular target is aimed at the orbit the
    // mission is judged on — the middle of the lowest and highest altitude of
    // the next revolution in the field — and flown along the velocity (six-DOF,
    // and the point mass from plan S20-WL's group (c)). A conic
    // circularisation leaves whatever eccentricity the field hides
    // from the osculating ellipse at cut-off: Electron's 600 km
    // sun-synchronous orbit came out 599–624 km, with its Curie stage's
    // attitude gas too low for another burn.
    const target = this.sim.plan.target;
    if (!burn.physicalObjective && this.aimableShape(burn, el, stage)) {
      burn.physicalObjective = { measure: 'mean', altitudeM: (target.apogee + target.perigee) / 2 };
    }
    let tGo: number;
    let atNode = false;
    if (burn.kind === 'raiseApoapsis') {
      burn.lowering = !physicalTarget(burn) && (burn.targetApoapsis ?? 0) < el.apoapsisAlt;
      // An apoapsis change is made at the periapsis. On a circular parking
      // orbit any point will do when raising ('asap'), but a trim that has to
      // bring the apoapsis *down* must be flown at the periapsis or it digs
      // the opposite side of the orbit out instead.
      // `timeToPeriapsis` needs a line of apsides to exist. Below e ≈ 0.001 the
      // eccentricity vector is numerical noise, argp is arbitrary and the
      // function returns a time to a point that means nothing — which is how a
      // 4 m/s "periapsis trim" came to be flown at the apoapsis and ratchet the
      // periapsis DOWN one kilometre per revolution (audit items B6, B40(6)).
      const apsidesDefined = el.e > 1e-3;
      // A transfer whose plane changes at its apoapsis starts at the node from a slightly elliptic parking orbit too, or the apoapsis lies where
      // the change does nothing: Falcon 9 left its 165 x 335 km orbit at the perigee, 28 degrees north, and its burns there turned the plane by
      // 0.2 of the 7 degrees asked for. Up to e = 0.02 the raise costs at most 3 % more at the node than at the perigee.
      // On a round one the node is as well defined as ever, only the apsides are not. The wait for it was dropped with them until 2026-12-25: Angara-A5
      // left its round parking orbit wherever its third stage had put it, and its first flight's transfer to geostationary orbit ended at 31 degrees.
      // A trim that leaves the orbit round does not wait: its plane change goes to a node whatever it does to the apsides, and by the time it got there
      // the osculating apoapsis has moved by more than the trim (Soyuz-2.1b at 541 km, 9 km short of its shell: 566 km at the node, and the burn cut off at once).
      const staysRound = !apsidesDefined && (burn.targetApoapsis ?? 0) - el.periapsisAlt <= 1e-3 * 2 * el.a;
      atNode = burn.atU === 'node' && !burn.lowering && el.e <= NODE_START_MAX_E && !staysRound;
      if (apsidesDefined && !atNode && (el.e > 0.01 || burn.lowering)) {
        tGo = timeToPeriapsis(el);
        // Insertion happens at the periapsis, so `timeToPeriapsis` is almost a
        // whole revolution: burn now instead of wasting an orbit when the
        // periapsis has only just gone by.
        if (isFinite(el.period) && tGo > el.period - 150) tGo = 0;
      }
      else if (burn.atU === 'asap' || (!apsidesDefined && !atNode)) tGo = 0;
      else if (burn.atU === 'node') tGo = Math.min(timeToArgumentOfLatitude(el, 0), timeToArgumentOfLatitude(el, Math.PI));
      else tGo = timeToArgumentOfLatitude(el, burn.atU);
    } else {
      // Circular orbit: the "apoapsis" is a meaningless point on it, so a burn
      // that shapes the orbit AND changes the plane has to be flown at a node,
      // where a plane change is cheapest and well defined.
      const turns = burn.targetInclination !== undefined;
      atNode = turns && el.e <= 1e-3;
      if (atNode) tGo = Math.min(timeToArgumentOfLatitude(el, 0), timeToArgumentOfLatitude(el, Math.PI));
      // On a nearly round one the apoapsis gives way to a node beside it, while
      // the plane has further to go than the orbit is out of round: a trim of
      // 3 m/s at 35 700 km puts the apoapsis 2 to 15 degrees from the node, and
      // the change made there left 1.5 to 5.3 of its 23 degrees to a third burn.
      else if (turns && el.e > 1e-3 && el.e <= NODE_START_MAX_E && Math.abs(burn.targetInclination! - el.i) > el.e
        && Math.abs(Math.cos(el.argp)) > NODE_BY_APOAPSIS) tGo = timeToArgumentOfLatitude(el, Math.cos(el.argp) < 0 ? 0 : Math.PI);
      else if (turns && this.planeToNode && el.e <= NODE_START_MAX_E && Math.abs(burn.targetInclination! - el.i) > INCLINATION_TOLERANCE) {
        atNode = true;
        tGo = Math.min(timeToArgumentOfLatitude(el, 0), timeToArgumentOfLatitude(el, Math.PI));
      }
      else tGo = el.e <= 1e-3 ? 0 : physicalApex ? physicalApex.timeS : timeToApoapsis(el);
      // The burn that ends an insertion fallen short: with the apoapsis only just gone by, and a revolution in the air before it comes round again, it is made now.
      // Electron's second stage, 15 m/s short of 180 km, left the kick stage at 130 × 180 km, 18 s past the apoapsis, and the burn waited a revolution.
      // Not a burn of many minutes: a kick stage of 100 N chased the speed of a circle for 81 minutes while it sank, and none of its trims brought it back.
      if (burn.kind === 'circularize' && !atNode && el.apoapsisAlt < NO_WAIT_BELOW && tGo > el.period - 150
        && this.sim.vehicle.burnTimeFor(norm(sub(desiredVelocity(s.r, s.v, burn.kind, burn.targetApoapsis, burn.targetPeriapsis, burn.targetInclination), s.v)), true, stage.index) < NO_WAIT_LONGEST_S) tGo = 0;
    }
    if (burn.kind === 'raiseApoapsis' && tGo > 0 && !atNode && el.e > 1e-3 && (el.e > 0.01 || burn.lowering)) {
      const peri = nextApsis(this.sim.earth, s, s.t, 'periapsis', { includeInitial: true, forecast: true });
      if (!peri) { this.failRigidOrbitPrediction(); return; }
      // Keep explicit node/argument choices. Replace only the apsis-timed path.
      tGo = peri.timeS > el.period - 150 ? 0 : peri.timeS;
    }
    if (burn.physicalObjective) {
      // A final correction is flown at the true extreme of the revolution —
      // the highest point to lift the lowest, the lowest to bring the highest
      // down — which on a round orbit in the field need not be the next local apsis.
      const extremes = physicalApsides(this.sim.earth, s, s.t, { forecast: true });
      if (!extremes) { this.failRigidOrbitPrediction(); return; }
      const round = this.sim.plan.target;
      // after a planned burn a circle waits for the best point, as it always has; an ellipse that is all but round was lit at once before too
      tGo = (this.trimsInsertion() || (burn.physicalObjective.measure === 'mean' && round.apogee - round.perigee >= 1e3) ? this.atOnce(burn, el, stage) : null)
        ?? (burn.kind === 'raiseApoapsis' ? extremes.periapsisTimeS : extremes.apoapsisTimeS);
      atNode = false;
    }
    if (!isFinite(tGo)) tGo = 0;
    let at = propagateCoast(this.sim.earth, s, s.t, tGo, { forecast: true });
    // Six-DOF, a cut-off just past a suborbital apex (Angara-A5 to low orbit
    // with its fairing kept to the third stage: SECO at 200.5 km, 1 km after
    // the 201.6 km apex, perigee -602 km): the next apoapsis is a revolution
    // away through the Earth, the coast prediction rightly reports the impact,
    // and the mission used to end there with the kick stage full. The apex is
    // where it is: burn now. Only when the prediction has failed, so every
    // flight it did not fail is flown as before. So too with the perigee in the
    // air (Long March 5 with 6.25 t to 180 km at 19.5°: its core ran out at the
    // apex, perigee 10 km, and the mission ended there with a full second stage).
    if (!at && el.periapsisAlt < ORBIT_INSERTION_FLOOR) {
      tGo = 0;
      at = { r: s.r, v: s.v };
    }
    if (!at) { this.failRigidOrbitPrediction(); return; }
    const vDes = desiredVelocity(at.r, at.v, burn.kind, burn.targetApoapsis, burn.targetPeriapsis, burn.targetInclination);
    let dv = norm(sub(vDes, at.v));
    if (physicalTarget(burn)) {
      const shot = burn.physicalObjective ? this.physicalObjectiveShot(burn, at, s.t + tGo) : this.physicalApexShot(burn, at, s.t + tGo);
      // On an orbit all but round the field moves the apex by more than this trim would, and no speed here puts the next one on the
      // target. That is no reason to give up the plane change behind it, which used to end 8 to 11 degrees short with the tank half
      // full (Soyuz-2.1b from Plesetsk to the 53 degree shell and to the station): the trim is left out and the plan goes on. Only
      // when the prediction has failed, so every flight it did not fail is flown as before.
      if (!shot && this.trimBeforeAnother(burn)) {
        this.leaveOutTrim(burn);
        this.scheduleNextBurn(el);
        return;
      }
      if (!shot) { this.failRigidOrbitPrediction(); return; }
      const correction = shot.speedMS - norm(at.v);
      burn.lowering = correction < 0; dv = Math.abs(correction);
      if (burn.physicalObjective) this.rigidAim = { burn, direction: scale(normalize(at.v), correction < 0 ? -1 : 1), requiredDv: dv };
    }
    const e = stage.spec.engine;
    const thrust = e.count * e.thrustVac * stage.engineFraction;
    // By the stage that flies it: the one below may still be on, let go in a moment, and a burn of minutes on Electron's kick stage was
    // timed as the seconds the second stage would take on what is left in its tanks, and began at the apsis, not half of itself before.
    // (Six-DOF plans it again once that stage is off.)
    const tBurn = thrust > 0 ? this.sim.vehicle.burnTimeFor(dv, true, stage.index) : 1e9;
    const period = isFinite(el.period) ? el.period : 5400;
    // An aimed correction is one impulse: it gets the time it needs, as long as it is short beside the revolution. A satellite's own
    // 22 N engine needed 538 to 595 s for one, was stopped by the limit at 528 to 543, and the orbit it had reached was called a miss.
    const maxDur = burn.physicalObjective ? Math.max(this.maxBurnDurationFor(burn, el), Math.min(AIMED_MARGIN * tBurn, AIMED_ARC * period)) : this.maxBurnDurationFor(burn, el);
    burn.maxDuration = maxDur;
    const tBurnThis = Math.min(tBurn, maxDur);
    let tStart = s.t + tGo - tBurnThis / 2;
    // `atU: 'asap'` means "any point on a circular parking orbit will do", and
    // for a burn that RAISES the apoapsis that is true. It is false for a
    // retrograde trim, and this override applying to one was the whole of the
    // B6 symptom that survived the last wave (audit item B6, review follow-up):
    // `planBurns` marks a circular target 'asap', `tGo` was correctly set to
    // `timeToPeriapsis`, and this line then threw it away and re-armed the burn
    // 30 s later — i.e. at the apoapsis the previous shape burn had just ended
    // at. The slew guard below then added a whole period, which preserves the
    // orbital position, so the trim ignited at the APOAPSIS every time: it dug
    // the periapsis out at ~19 km/s of apsis rate, the "never dig the periapsis
    // out" safety in `checkBurn` stopped it on its first or second step, the
    // apoapsis had not moved, and the re-planner scheduled the same burn again.
    // Measured on atlasv551/iss/50: burnStart 4793/10453/16033, two of them one
    // second long, apoapsis pinned at 480.0 km against a 420 km target for
    // 4.4 hours. (The audit's suggested cause — `desiredVelocity` clamping
    // rP = min(rP, rm) — is not it: that clamp only bites when the target
    // periapsis is ABOVE the current radius, which cannot happen at the point a
    // lowering burn is flown from. Instrumented per-step, `desiredVelocity`
    // returned the correct retrograde target throughout.)
    // Nor is it true of an aimed correction, whose direction is that of the velocity where it is aimed: lit 30 s after the cut-off with
    // the attitude of a perigee half a revolution ahead it braked (H3 to 185 x 195 km: 140 to 151 degrees off the flight, and 10 km lower).
    if (burn.kind === 'raiseApoapsis' && burn.atU === 'asap' && el.e <= 0.01 && !burn.lowering && !burn.physicalObjective) {
      tStart = s.t + 30;
    } else if (burn.kind !== 'raiseApoapsis' && el.periapsisAlt < 120e3) {
      // suborbital: no second chance; burn now unless the apoapsis is clearly still ahead
      tStart = tGo < period / 2 ? Math.max(s.t + 1, s.t + tGo - tBurnThis / 2) : s.t + 1;
    } else if (tStart < s.t + 1) {
      // too late to centre the burn on the node ahead: the other one is half a revolution on, and as good
      if (atNode) tStart += period / 2;
      else if (tGo < 60) tStart = s.t + 1;
      else tStart = s.t + tGo + period - tBurnThis / 2;
    }
    // A retrograde trim has to be flown at the periapsis (anywhere else it
    // moves the periapsis instead), and the stack needs time to turn around
    // first — the attitude slew rate is a few degrees per second.
    if (burn.lowering && tStart - s.t < 120 && isFinite(period)) tStart += period;
    // Deadband (audit item B6). A burn whose velocity-to-be-gained is smaller
    // than what would move the apsis it is aiming at by a fifth of the
    // acceptance band does nothing useful: it ignites and reports
    // `evt.burnComplete` inside a single integration step, the apsis does not
    // move, and the re-planner schedules the same burn again next revolution.
    //
    // The threshold is derived, not guessed. Burning δv at radius r on an orbit
    // of semi-major axis a moves the OPPOSITE apsis by δr = 4a²vδv/μ, so the
    // impulse worth flying is δv = μ δr /(4 a² v). At a 500 km circular target
    // that makes a fifth of the 10 km band 0.55 m/s; at a geostationary
    // transfer's apogee, a fifth of the 2 km perigee band is 0.21 m/s — which is
    // exactly why a single fleet-wide "3 m/s" constant could not work for both.
    const bandM = apsisTolerance(burn.kind === 'raiseApoapsis' ? burn.targetApoapsis ?? 0 : burn.targetPeriapsis ?? 0);
    const aBurn = Math.max(1e6, isFinite(el.a) && el.a > 0 ? el.a : norm(at.r));
    const vBurn = Math.max(1, norm(at.v));
    const deadband = Math.max(0.05, Math.min(20, (MU_EARTH * 0.2 * bandM) / (4 * aBurn * aBurn * vBurn)));
    if (dv < deadband) {
      burn.done = true;
      s.currentBurn = null;
      // The correction of a mean that is right already: nothing flown will change it, and the mission used to end here, off its target.
      if (this.finalCorrections > 0 && !this.outOfRound && burn.physicalObjective?.measure === 'mean') {
        this.outOfRound = true;
        this.finalCorrections = 0;
      }
      // On to the next burn, or round again with nothing planned:
      // `scheduleNextBurn` flies a physical correction if the orbit still
      // misses the band (six-DOF, and the point mass since plan S20-WL's
      // group (c)), and ends the mission otherwise.
      this.scheduleNextBurn(el);
      return;
    }
    s.nextBurnTime = tStart;
    s.currentBurn = burn;
    this.burnStage = stage;
    if (this.sim.rigidRuntime) {
      this.rigidScheduledContext = this.rigidOrbitContext();
      this.rigidCoastIntervened = false;
    }
    const ignition = this.rigidForecastAt(burn, tStart);
    if (!ignition) { this.failRigidOrbitPrediction(); return; }
    this.planTurn(burn, ignition, tStart);
    burn.dvEstimate = dv;
    this.sim.event('evt.burnScheduled', 'info', { kind: burn.kind, ...this.sense(burn), dv: Math.round(dv), tgo: Math.round(tStart - s.t), dur: tBurnThis < 10 ? +tBurnThis.toFixed(1) : Math.round(tBurnThis) });
    const stRef = stage;
    // Staging still pending: retry shortly, checking the stage again each time.
    // A retry that did not look again landed on the same instant as the
    // separation it was waiting for, ahead of it, and relit the spent stage
    // (Vega-C's solid Zefiro 9) while the AVUM+ that took over was never lit.
    // While that separation is still to come it waits however long it takes: Vega-C lets
    // its third stage go 38 s after the burn, and 30 tries lit the spent motor before that.
    let retries = 0;
    const start = (): void => {
      const st = this.sim.vehicle.active, parting = this.sim.pending.some((p) => p.label === 'stageSep');
      if ((!st || st.index !== stRef.index) && (parting || retries++ < 30)) {
        this.sim.schedule(this.sim.state.t + 1, 'burnStart', start);
        return;
      }
      this.startBurn(burn);
    };
    this.sim.schedule(tStart, 'burnStart', start);
  }

  /**
   * How long a six-DOF burn may wait for its attitude, s: what the stage's
   * attitude thrusters need to stop the rotation it has now and then swing it
   * half a turn, at the controller's braking share, with half as much again in
   * hand — never less than the pre-orientation time, never more than half an
   * hour. A stage that cut off turning at 1.4 °/s on 27 N thrusters needs
   * minutes to stop before it can even start to turn back; a fixed 240 s
   * declared that a pointing failure.
   */
  private alignmentAllowance(): number {
    const runtime = this.sim.rigidRuntime, snapshot = runtime?.snapshot, rigid = this.sim.state.rigid;
    if (!runtime || !snapshot || !rigid) return BURN_PREORIENT_TIME;
    const acceleration = runtime.coastArrestRate(snapshot, 1);
    if (!(acceleration > 0) || !Number.isFinite(acceleration)) return BURN_PREORIENT_TIME;
    const needed = norm(rigid.omegaBody) / acceleration + 2 * Math.sqrt(Math.PI / acceleration);
    return Math.min(MAX_ALIGNMENT_S, Math.max(BURN_PREORIENT_TIME, 1.5 * needed));
  }

  /** The plane of an apoapsis burn that changes the plane for good: the line of nodes at `at` is kept and the plane turned to the new inclination. Null for a small correction. */
  private nodeKeepingPlane(burn: BurnPlan, at: { r: Vec3; v: Vec3 }): Vec3 | null {
    if (burn.kind !== 'shapeAtApoapsis' || burn.targetInclination === undefined) return null;
    const el = elementsFromState(at.r, at.v);
    return Math.abs(burn.targetInclination - el.i) > 0.5 * DEG ? planeNormal(burn.targetInclination, el.raan) : null;
  }

  /** What an event says of a burn that brings the apogee down: its kind is 'raiseApoapsis' like that of one that lifts it. */
  private sense(burn: BurnPlan): Record<string, number> {
    return burn.kind === 'raiseApoapsis' && burn.lowering ? { lowering: 1 } : {};
  }

  startBurn(burn: BurnPlan): void {
    const s = this.sim.state;
    if (this.sim.rigidRuntime && (burn.done || s.status === 'orbit' || s.status === 'failed')) return;
    if (this.sim.rigidRuntime?.command.mode === 'manual') { this.rigidCoastIntervened = true; return; }
    if (this.sim.rigidRuntime && s.status === 'coast' && this.rigidScheduledContext !== null
      && (this.rigidCoastIntervened || this.rigidScheduledContext !== this.rigidOrbitContext())) {
      this.checkCoast(elementsFromState(s.r, s.v)); return;
    }
    const st = this.sim.vehicle.active;
    if (!st) {
      this.finishBurnIncomplete();
      return;
    }
    if (!st.ignited || st.cutoff) {
      this.sim.vehicle.igniteStage(st, s.t);
      this.sim.event('evt.ignition', 'major', this.sim.stageParams(st));
    }
    s.status = 'burn';
    s.note = 'burn';
    s.currentBurn = burn;
    s.burnStartTime = s.t;
    this.alignmentAllowanceS = this.alignmentAllowance();
    s.burnDvRemaining = Math.max(0.05, burn.dvEstimate);
    this.lastBurnDv = Infinity;
    this.minBurnDv = Infinity;
    this.burnIgnited = false;
    this.litAt = NaN;
    this.rigidTransfer = null;
    s.burnPlaneNormal = null;
    this.alongPath = this.onlyRaisesPerigee(burn, elementsFromState(s.r, s.v));
    this.takenOver = false;
    if (burn.kind === 'shapeAtApoapsis' && burn.targetInclination !== undefined) {
      const turn = this.nodeKeepingPlane(burn, s);
      if (turn) {
        s.burnPlaneNormal = turn;
      } else {
        // Small correction: the plane through the burn's own ignition point, on the coast to it in the field.
        const at = this.rigidForecastAt(burn, Math.max(s.t, s.nextBurnTime));
        if (!at) { this.failRigidOrbitPrediction(); return; }
        const curNormal = normalize(cross(at.r, at.v));
        s.burnPlaneNormal = planeNormalThrough(normalize(at.r), burn.targetInclination, curNormal);
      }
    }
    this.sim.event('evt.burnStart', 'major', { kind: burn.kind, ...this.sense(burn), ...this.sim.stageParams(st) });
  }

  /**
   * An engine is lost, or a stage with it. If it is the one that was to fly the next burn, or is flying it, or is to go on with it, the
   * rest is planned again with what is left: the next stage or the satellite's own engine takes it over, and with neither the orbit as
   * it is ends the mission. Without this a dead engine was lit and "burned" to its time limit, ten minutes or more.
   *
   * @param gone the stage itself has let go in the middle of its burn: the one above it is sound, and its burn is planned anew too
   */
  engineLost(gone = false): void {
    const s = this.sim.state, active = this.sim.vehicle.active;
    const flies = s.status === 'coast' ? this.burnStage : active && (this.parting() || active.burnedOut) ? this.sim.vehicle.stages[active.index + 1] : active;
    if ((s.status !== 'coast' && s.status !== 'burn') || !s.currentBurn || !flies
      || (flies.engineFraction > 0 && !flies.burnedOut && !(gone && s.status === 'burn'))) return;
    this.sim.pending = this.sim.pending.filter((action) => action.label !== 'burnStart');
    this.takenOver = s.status === 'burn' && this.alongPath;
    if (s.status === 'burn' && this.sim.vehicle.active) this.sim.vehicle.cutoffStage(this.sim.vehicle.active, s.t);
    s.currentBurn = null; s.nextBurnTime = -1; s.burnDvRemaining = 0; s.burnPlaneNormal = null;
    s.status = 'coast'; s.note = 'coast';
    this.burnStage = null;
    if (this.parting()) this.planAfterParting();
    else this.planAnew(elementsFromState(s.r, s.v));
  }

  /**
   * Plan what is left from the orbit as it is, with every allowance back: what flies it has changed, and the burns as they were planned
   * hold aims that were worked out for another engine (Soyuz-2.1b's Fregat lost on the way to 600 km: the weather satellite was left at
   * 200 km, its tanks full, because the height aimed at for Fregat has no solution on an engine of 200 N).
   */
  private planAnew(el: OrbitalElements): void {
    this.replans = 0; this.stalledReplans = 0; this.lastResidual = Infinity;
    this.finalCorrections = 0; this.outOfRound = false; this.rigidApexCorrections = 0; this.apexAdrift = this.planeToNode = false;
    this.replanRemainingBurns(el);
    this.scheduleNextBurn(el);
  }

  /** A stage has still to let go. */
  private parting(): boolean {
    return this.sim.pending.some((p) => p.label === 'stageSep');
  }

  /** Plan the next burn once the stage under it has gone. */
  private planAfterParting(): void {
    this.sim.schedule(this.sim.state.t + 1, 'burnPlan', () => {
      const s = this.sim.state;
      if (s.status !== 'coast' || this.sim.isFailed()) return;
      if (this.parting()) this.planAfterParting();
      else this.planAnew(elementsFromState(s.r, s.v));
    });
  }

  checkCoast(el: OrbitalElements): void {
    if (!this.sim.rigidRuntime) return; // legacy pending action starts the burn
    if (this.sim.rigidRuntime.command.mode === 'manual') { this.rigidCoastIntervened = true; return; }
    if (!this.sim.state.currentBurn || this.rigidScheduledContext === null) return;
    if (this.rigidCoastIntervened || this.rigidScheduledContext !== this.rigidOrbitContext()) {
      // A manual impulse, separation or engine failure invalidates both the
      // stored prediction and its delayed ignition callback.
      this.sim.pending = this.sim.pending.filter(action => action.label !== 'burnStart');
      this.rigidBurnForecast = null; this.rigidTransfer = null;
      this.sim.state.currentBurn = null; this.sim.state.nextBurnTime = -1;
      // A changed operator command/body/engine is a new planning context, not
      // a failed automatic burn. Do not consume stall or correction allowances
      // merely by switching modes while the engines remain off.
      this.planAnew(el);
    }
  }

  /**
   * Judge the burn in flight. `el` is the orbit the burn would leave behind
   * if it were cut off now — the osculating orbit plus the `tailDv` m/s the
   * engine's tail-off still adds along the thrust axis — so every completion
   * test below anticipates the tail-off, as real cut-off logic does.
   */
  checkBurn(el: OrbitalElements, tailDv = 0): void {
    const s = this.sim.state;
    const b = s.currentBurn;
    if (!b) return;
    // Six-DOF can genuinely lose coast pointing authority (for example, empty
    // RCS with the main engine held behind the alignment gate). The old small-
    // trim checks have no time limit below 40 m/s, so this otherwise waits
    // forever. Allow what the stage's thrusters need (`alignmentAllowanceS`),
    // then report the actual pointing failure without inventing a propulsive
    // delta-v shortage.
    if (this.sim.rigidRuntime?.command.mode === 'auto' && !this.burnIgnited
      && s.t - s.burnStartTime >= this.alignmentAllowanceS
      && el.e < 1 && el.periapsisAlt > 120e3) {
      this.sim.event('evt.burnAlignmentTimeout', 'warn', { seconds: Math.round(this.alignmentAllowanceS) });
      for (const planned of this.sim.plan.burns) planned.done = true;
      s.burnDvRemaining = 0;
      s.burnPlaneNormal = null;
      s.thrust = 0; s.throttle = 0; s.coreThrottle = 0; s.boosterThrottle = 0;
      this.reachTargetOrbit(el, false);
      return;
    }
    let complete = false;
    if (this.burnIgnited && Number.isNaN(this.litAt)) this.litAt = s.t;
    if (physicalTarget(b)) {
      complete = this.burnIgnited && !!this.rigidTransfer
        && this.rigidTransfer.deliveredDv + tailDv >= this.rigidTransfer.requiredDv - 0.01;
      if (!complete && this.burnIgnited && s.t - this.litAt > (b.maxDuration ?? 300)) {
        // An aimed burn that its time limit ends has still moved the orbit: it is judged, and corrected from there.
        if (this.sim.vehicle.active) this.sim.vehicle.cutoffStage(this.sim.vehicle.active, s.t);
        b.done = true;
        s.currentBurn = null;
        // (for good: what is left to correct is a burn of its own)
        this.sim.event('evt.burnComplete', 'success', {
          kind: b.kind, ...this.sense(b), ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000), inc: +(el.i * RAD).toFixed(2),
        });
        s.status = 'coast';
        s.note = 'coast';
        this.scheduleNextBurn(el);
        return;
      }
    } else if (b.kind === 'raiseApoapsis') {
      const target = b.targetApoapsis ?? 0;
      const tolA = Math.max(2e3, target * 0.002);
      if (el.e >= 1) complete = true; // escaped: stop before it gets worse
      // Completion is judged on the apoapsis itself. The velocity-to-be-gained
      // figure is only meaningful exactly at the periapsis, so it must not be
      // allowed to end the burn.
      else if (b.lowering ? this.apexOf(el, b, target + tolA) <= target + tolA : this.apexOf(el, b, target - tolA) >= target - tolA) complete = true;
      // Safety: a retrograde apoapsis trim must never dig the periapsis out of
      // the orbit — and never below the insertion floor whatever the target is.
      // The floor half is the same rule as `abandonInsertion`, stated where the
      // burn is commanded rather than where its consequences arrive; for every
      // target in the fleet the 20 km band below the target perigee is already
      // the binding one, so it is explicitness rather than a change.
      else if (b.lowering && el.periapsisAlt < Math.max(ORBIT_INSERTION_FLOOR, this.sim.plan.target.perigee - 20e3)) complete = true;
      else if (s.t - s.burnStartTime > (b.maxDuration ?? this.maxBurnDurationFor(b, el)) && el.e < 1 && el.periapsisAlt > 120e3) {
        // low-thrust stage: split the apogee-raising into several perigee burns
        const st = this.sim.vehicle.active;
        if (st) this.sim.vehicle.cutoffStage(st, s.t);
        this.sim.event('evt.burnPaused', 'info', { ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000) });
        s.currentBurn = null;
        s.status = 'coast';
        s.note = 'coast';
        // Re-plan from the orbit the paused burn actually left behind, exactly
        // as a completed burn does. Both pause branches used to go straight to
        // `scheduleNextBurn`, so a multi-pass Briz-M or Fregat kept flying the
        // burn list it had before the pass (audit item B6).
        this.replanRemainingBurns(el);
        if (!this.sim.plan.burns.some((x) => !x.done)) {
          this.reachTargetOrbit(el);
          return;
        }
        this.scheduleNextBurn(el);
        return;
      }
    } else {
      const dv = s.burnDvRemaining;
      // The cut-off floor has to be below the smallest burn the planner will
      // schedule, or a sub-metre-per-second apsis trim completes on its first
      // step having done nothing. `scheduleNextBurn`'s deadband is as low as
      // 0.05 m/s at a geostationary apogee, so this is too.
      if (dv - tailDv < 0.05) complete = true;
      // Passed the minimum. Six-DOF compares with the least Δv-to-go since the
      // engine lit, not with the step before: its 0.01 s steps add ~0.02 m/s
      // each once past the minimum, under the 2 % rise the test asks of one
      // step, and Briz-M flew a 7 m/s GTO perigee trim through its minimum and
      // on until its tanks were dry. (Point-mass keeps the step-to-step form, and ends well past the minimum as well: a satellite's 22 N
      // engine, started half a minute before the apoapsis, left it at 15.7 m/s to go and burned until it was dry, 33 m/s into 184.)
      else if (dv < 40 && (this.sim.rigidRuntime
        ? this.burnIgnited && dv > this.minBurnDv * 1.02 + 0.002
        : dv > this.lastBurnDv * 1.02 + 0.002 || (this.burnIgnited && dv > this.minBurnDv * 1.1 + 0.5))) complete = true;
      else if ((dv > 40 || this.alongPath) && s.t - s.burnStartTime > (b.maxDuration ?? this.maxBurnDurationFor(b, el)) && el.e < 1 && el.periapsisAlt > 120e3) {
        // long low-thrust apogee burn: continue at the next apoapsis (a raise steered along the path whatever it has left, for nothing else ends it before it has gone round the orbit)
        const st = this.sim.vehicle.active;
        if (st) this.sim.vehicle.cutoffStage(st, s.t);
        this.sim.event('evt.burnPaused', 'info', { ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000) });
        s.currentBurn = null;
        s.status = 'coast';
        s.note = 'coast';
        // Re-plan from the orbit the paused burn actually left behind, exactly
        // as a completed burn does. Both pause branches used to go straight to
        // `scheduleNextBurn`, so a multi-pass Briz-M or Fregat kept flying the
        // burn list it had before the pass (audit item B6).
        this.replanRemainingBurns(el);
        if (!this.sim.plan.burns.some((x) => !x.done)) {
          this.reachTargetOrbit(el);
          return;
        }
        this.scheduleNextBurn(el);
        return;
      }
      this.lastBurnDv = dv;
      if (this.burnIgnited) this.minBurnDv = Math.min(this.minBurnDv, dv);
    }
    if (complete) {
      // A burn that ignited and finished inside two seconds cannot have moved
      // the apsis it was aimed at; `replanRemainingBurns` treats that as a
      // whole stall allowance rather than half of one.
      const noOpBurn = s.t - s.burnStartTime < 2;
      const st = this.sim.vehicle.active;
      if (st) this.sim.vehicle.cutoffStage(st, s.t);
      b.done = true;
      s.currentBurn = null;
      this.sim.event('evt.burnComplete', 'success', {
        kind: b.kind, ...this.sense(b), ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000), inc: +(el.i * RAD).toFixed(2),
      });
      if (b.kind === 'circularize' && !this.sim.events.some((e) => e.key === 'evt.parkingOrbit')) {
        // Nothing under the insertion floor is a parking orbit. A circularise
        // burn flown from a trajectory that is still sinking ends when the
        // vehicle matches circular speed at whatever radius it has reached by
        // then, and that radius follows the vehicle down: Proton-M/Briz-M with
        // 5.75 t reported "parking orbit 94 × 94 km" and then flew a 43-minute
        // transfer with a 94 km perigee. The burn is complete either way and
        // the re-planner carries on from the orbit achieved, but calling that
        // an insertion is how a failed one came to look like a good one.
        if (el.periapsisAlt >= ORBIT_INSERTION_FLOOR) {
          this.sim.event('evt.parkingOrbit', 'success', {
            ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000), inc: +(el.i * RAD).toFixed(2),
            dv: Math.round(this.sim.vehicle.deltaVRemaining()),
          });
        } else {
          this.sim.event('evt.lowPerigee', 'warn', { pe: Math.round(el.periapsisAlt / 1000) });
        }
      }
      // A short physical-apex correction deliberately changes the temporary
      // conic before the original shape burn. Its real delivered impulse is
      // not a no-op and must not be rejected by the conic progress heuristic.
      if (!physicalTarget(b)) this.replanRemainingBurns(el, noOpBurn);
      // The mission ends through `scheduleNextBurn` too, once the tail-off is
      // over, so that an orbit whose physical apsides still miss the band gets
      // its correction (`finalPhysicalCorrection`): six-DOF, and since plan
      // S20-WL's group (c) the point mass.
      s.status = 'coast';
      s.note = 'coast';
      this.scheduleNextBurn(el);
    }
  }

  /**
   * Re-plan the burns that are still outstanding from the orbit that was
   * actually achieved. Without this the sequence computed before liftoff is
   * flown even when the ascent inserted 300 km high or 100 m/s short, and the
   * mission ends "off target" although the propellant to fix it was there.
   */
  replanRemainingBurns(el: OrbitalElements, noOpBurn = false): void {
    if (!(el.e < 1) || !isFinite(el.apoapsisAlt) || el.periapsisAlt < 100e3) return;
    // Stop on the RESIDUAL, not on a counter (audit items B5/B6). The hard
    // `replans >= MAX_REPLANS` freeze left the outstanding burns in the plan and
    // returned, so the caller scheduled the same burn that had just failed to
    // converge, again, forever: `vulcan/leo` at 50 % payload sat in `coast`
    // indefinitely at 596 × 499 km. The counter is still a backstop, but when it
    // runs out — or when a whole replan cycle stopped making progress — the
    // outstanding burns are dropped so the mission ends and `reachTargetOrbit`
    // reports what it actually achieved.
    //
    // A NO-OP burn spends the whole allowance at once (review follow-up). The
    // stop was asked to trip after a single non-improving cycle so a stuck
    // mission ends in minutes rather than the measured 3.9–4.4 hours of hung
    // coast; flying that as a flat `stalledReplans >= 1` costs a real mission —
    // `tests/ascent.test.ts`'s equatorial GTO needs one cycle that does not
    // improve the summed residual and then converges, and with the flat rule it
    // ends at 28 754 × 35 667 km instead of on target (measured).
    //
    // So the discriminator is what the burn DID, not how many cycles have run.
    // A burn that ignited and reported complete inside two seconds moved
    // nothing — that is the exact B6 signature — and one of those is enough.
    // A burn that ran for a meaningful time and still did not help keeps the
    // two-cycle allowance it had, and so does a no-op while the plane is still
    // to be turned: the plane change behind a trim was dropped with it, and
    // such a mission could only miss (Angara-A5 with 5.1 t to the orbit of the
    // ISS from Plesetsk, 1 degree off its plane with 2 280 m/s left).
    const residual = Math.abs(el.apoapsisAlt - this.sim.plan.target.apogee)
      + Math.abs(el.periapsisAlt - this.sim.plan.target.perigee)
      + Math.abs(el.i - this.sim.plan.target.inclination) * 1e6;
    const planeLeft = Math.abs(el.i - this.sim.plan.target.inclination) > INCLINATION_TOLERANCE;
    if (residual > this.lastResidual - 1e3) this.stalledReplans += noOpBurn && !planeLeft ? 2 : 1;
    else this.stalledReplans = 0;
    this.lastResidual = Math.min(this.lastResidual, residual);
    // Given up with the plane still to be turned, on an orbit all but round: its top lies wherever the last trim left it, and a
    // plane change flown there, far from a node, hardly turns it (Soyuz-2.1b from Plesetsk with 1.21 t to the 53 degree shell:
    // two tries, and the end at 62.8 degrees with 3.7 km/s aboard). It is tried at a node, once, by a stage that has what the
    // rest costs, with what the satellite's own engine adds in ten passes: one that runs dry on the way there can lose the
    // orbit it has. Only where the mission used to end, so every other flight is flown as before.
    if (this.stalledReplans >= 2 && planeLeft && !this.planeToNode && el.e <= NODE_START_MAX_E) {
      const rest = replanBurns(this.sim.plan.target, el), own = this.sim.vehicle.stages.find((st) => st.spec.isSpacecraft && st.attached);
      const push = own ? own.spec.engine.count * own.spec.engine.thrustVac / (own.spec.dryMass + own.propellant) : 0;
      const help = rest.length > 0 ? Math.min(this.sim.vehicle.spacecraftDeltaV(), OWN_ENGINE_PASSES * this.maxBurnDurationFor(rest[0], el) * push) : 0;
      if (this.sim.vehicle.deltaVRemaining() + help >= rest.reduce((sum, b) => sum + b.dvEstimate, 0)) {
        this.planeToNode = true;
        this.stalledReplans = 0;
      }
    }
    if (this.replans >= MAX_REPLANS || this.stalledReplans >= 2) {
      for (const b of this.sim.plan.burns) b.done = true;
      return;
    }
    this.replans++;
    // The 2 m/s floor this filter used to carry threw away real corrections: at
    // a geostationary transfer's apogee, 1.1 m/s is 11 km of perigee — the whole
    // acceptance band — so every GTO mission kept whatever perigee the ascent
    // happened to give it (audit item B5). Whether a burn is worth flying is
    // decided in `scheduleNextBurn` against the apsis it would move, not here.
    const fresh = replanBurns(this.sim.plan.target, el)
      .filter((b) => b.dvEstimate > 0.05)
      .map((b) => (b.kind === 'raiseApoapsis' ? { ...b, lowering: (b.targetApoapsis ?? 0) < el.apoapsisAlt } : b));
    this.sim.plan.burns = [...this.sim.plan.burns.filter((b) => b.done), ...fresh];
  }

  finishBurnIncomplete(): void {
    const s = this.sim.state;
    const el = elementsFromState(s.r, s.v);
    if (s.currentBurn) s.currentBurn.done = true;
    s.currentBurn = null;
    if (el.e < 1 && el.periapsisAlt > 120e3) {
      // A last trim may run dry with the orbit inside every band already: that is the target orbit, whatever the trim still asked for.
      if (orbitResiduals(this.sim.plan.target, this.judgedElements(el), true).onTarget) { this.reachTargetOrbit(el); return; }
      this.sim.event('evt.insufficientDv', 'warn', { ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000), inc: +(el.i * RAD).toFixed(2) });
      this.reachTargetOrbit(el, false);
    } else {
      this.sim.event('evt.outOfPropellant', 'fail', { ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000) });
      this.sim.failSuborbital();
    }
  }

  /**
   * End of mission. `onTarget` is now only a *veto*: a caller that already knows
   * the mission fell short (a burn that could not be completed) passes false,
   * and everything else is decided by comparing the orbit with the target
   * (audit item B5). Before this, `evt.targetOrbit` was emitted unconditionally
   * from four call sites and the HUD said "target orbit achieved" on orbits that
   * were not — a 95 km high perigee at GTO, a quarter of a degree of plane error
   * on a geostationary mission, or simply whatever the plan happened to contain
   * when the re-planner ran out of budget.
   */
  reachTargetOrbit(elements: OrbitalElements, onTarget = true): void {
    const s = this.sim.state;
    const el = this.judgedElements(elements);
    const res = orbitResiduals(this.sim.plan.target, el, true);
    const hit = onTarget && res.onTarget;
    s.status = 'orbit';
    s.note = hit ? 'orbit' : 'orbitOffTarget';
    s.currentBurn = null;
    s.nextBurnTime = -1;
    this.sim.event(hit ? 'evt.targetOrbit' : 'evt.offTargetOrbit', hit ? 'success' : 'warn', {
      ap: Math.round(el.apoapsisAlt / 1000), pe: Math.round(el.periapsisAlt / 1000), inc: +(el.i * RAD).toFixed(2),
      raan: +(el.raan * RAD).toFixed(1), period: Math.round(el.period / 60),
      dv: Math.round(this.sim.vehicle.deltaVRemaining()),
      // Preserve the unrounded apsides used for this recorded verdict when
      // they differ from the frame's osculating ones (six-DOF). The result
      // panel's displayed-time metrics separately follow the replay frame.
      ...(el !== elements ? { apAltM: el.apoapsisAlt, peAltM: el.periapsisAlt } : {}),
      // M-LAUNCH-031: every number the verdict was judged on, unrounded, so the
      // result table re-judges exactly what this did (the rounded ones above
      // can fall back inside the band). Recorded only; nothing reads them in flight.
      apJudgedM: el.apoapsisAlt, peJudgedM: el.periapsisAlt, incJudgedRad: el.i, raanJudgedRad: el.raan,
      // `res.misses` is deliberately NOT put on the event. It used to be
      // joined into an English `miss` clause here — built inside
      // `orbitResiduals`, in physics — and no dictionary in en/ru/th declared
      // the placeholder, so it was dead payload that would have rendered as an
      // English fragment inside a Russian or Thai sentence the day one did
      // (review follow-up). Everything a presentation layer needs to say which
      // parameter missed is already here as numbers: `ap` / `pe` / `inc` /
      // `raan` against `sim.plan.target`, or `orbitResiduals` itself, which now
      // returns `OrbitMiss[]`.
    });
    const st = this.sim.vehicle.active;
    if (st) this.sim.vehicle.cutoffStage(st, s.t);
    if (!s.payloadSeparated && !this.sim.satellite.staysAttached) {
      this.sim.schedule(s.t + (this.sim.satellite.separationDelay ?? 15), 'payloadSep', () => this.sim.staging.separatePayload(false));
    }
    // C01: a parking orbit, with an injection to fly from it
    if (this.sim.cfg.orbit.injection) this.sim.apollo.begin();
    // C01: a spacecraft that comes home from this orbit, from the start of its retro sequence (Vostok-1: the
    // TDU-1's pressurising command at T+4,684.2 s, the engine's launch command 2.2 s later)
    const deorbit = this.sim.cfg.orbit.deorbit;
    if (deorbit && this.sim.satellite.descent) {
      const at = Math.max(s.t + 30, deorbit.time);
      this.sim.event('evt.deorbitPlanned', 'info', { t: at, min: Math.round(at / 60) });
      this.sim.schedule(at, 'deorbit', () => {
        if (this.sim.state.status === 'orbit' && this.sim.state.payloadSeparated) this.sim.escape.beginReturn();
      });
    }
  }

  /**
   * Steering and throttle during a burn. Null when the burn cannot go on (the
   * six-DOF transfer solution failed and the mission has been ended).
   */
  burnCommand(thrustFullVac: number, mass: number, maxAccel: number, up: Vec3): { dir: Vec3; throttle: number } | null {
    const s = this.sim.state;
    let dirCmd = s.dir;
    let throttleCmd = 0;
    const b = s.currentBurn!;
    const vDes = desiredVelocity(s.r, s.v, b.kind, b.targetApoapsis, b.targetPeriapsis, b.targetInclination, s.burnPlaneNormal ?? undefined);
    const dvVec = sub(vDes, s.v);
    const dvMag = norm(dvVec);
    s.burnDvRemaining = dvMag;
    if (b.kind === 'raiseApoapsis') {
      // apoapsis adjustment: thrust along (or against) the velocity vector.
      // Velocity-to-be-gained steering would fight the radial velocity away
      // from periapsis and waste propellant moving the periapsis instead.
      const need = norm(vDes) - norm(s.v);
      const sign = b.lowering ? -1 : 1;
      dirCmd = this.rigidAim?.burn === b ? this.rigidAim.direction : norm(s.v) > 1 ? scale(normalize(s.v), sign) : s.dir;
      s.burnDvRemaining = Math.abs(need);
      if (physicalTarget(b)) {
        if (this.rigidTransfer && this.rigidTransfer.context !== this.rigidOrbitContext()) this.handOver(b);
        s.burnDvRemaining = this.rigidTransfer
          ? Math.max(0, this.rigidTransfer.requiredDv - this.rigidTransfer.deliveredDv) : Math.max(0.05, b.dvEstimate);
      }
    } else if (b.physicalObjective) {
      // A physical perigee correction: along or against the velocity, sized
      // by shooting in the field at the aligned ignition state like an apex correction.
      if (this.rigidTransfer && this.rigidTransfer.context !== this.rigidOrbitContext()) this.handOver(b);
      dirCmd = this.rigidAim?.burn === b ? this.rigidAim.direction : norm(s.v) > 1 ? scale(normalize(s.v), b.lowering ? -1 : 1) : s.dir;
      s.burnDvRemaining = this.rigidTransfer
        ? Math.max(0, this.rigidTransfer.requiredDv - this.rigidTransfer.deliveredDv) : Math.max(0.05, b.dvEstimate);
    } else {
      const raise = this.alongPath ? this.perigeeRaise(b, s, s.elements, vDes) : null;
      dirCmd = raise ? raise.dir : dvMag > 0.01 ? scale(dvVec, 1 / dvMag) : s.dir;
      if (raise) s.burnDvRemaining = raise.dv;
    }
    // Light the engine only once the stack is pointing where the burn wants
    // to push. The pre-orient above covers a burn that was scheduled minutes
    // ahead, but several paths arm one for `s.t + 1` — a re-planned trim, a
    // remainder finished on the same pass — and a 3°/s slew cannot turn a
    // prograde stack round for a retrograde trim in one second: the first
    // seconds of thrust went in at ninety degrees to the commanded direction,
    // moving the wrong element and ending the burn on the "passed the
    // minimum" test. Suborbital is the exception, where every second of
    // thrust is worth more than its direction. Once lit, the burn stays lit
    // even if the command swings as the remaining Δv goes to zero.
    const gate = this.sim.rigidRuntime ? RIGID_BURN_IGNITION_ALIGNMENT : BURN_IGNITION_ALIGNMENT;
    let aligned = angleBetween(s.dir, dirCmd) < gate;
    if ((this.sim.rigidRuntime?.command.mode ?? 'auto') === 'auto' && physicalTarget(b)
      && !this.rigidTransfer && aligned) {
      // Solve at the actual aligned ignition state, including any time spent
      // waiting for attitude. The solution only commands finite thrust.
      if (!this.prepareRigidTransfer(b)) return null;
      dirCmd = this.rigidTransfer!.direction;
      aligned = angleBetween(s.dir, dirCmd) < gate;
      if (!aligned) this.rigidTransfer = null;
    }
    if (!this.burnIgnited && !aligned && s.elements.periapsisAlt > 120e3) {
      throttleCmd = 0;
    } else {
      // An engine lit at the burn start and held at zero throttle until the
      // stack was aligned spins up now, when the valves actually open.
      const st = this.sim.vehicle.active;
      if (!this.burnIgnited && st && !(st.level > 0)) this.sim.vehicle.markStart(st, s.t);
      this.burnIgnited = true;
      throttleCmd = 1;
      if (thrustFullVac / mass > maxAccel && maxAccel > 0) throttleCmd = maxAccel / (thrustFullVac / mass);
    }
    s.ascentPhase = null;
    s.pitchCmd = Math.asin(Math.max(-1, Math.min(1, dot(dirCmd, up)))) * RAD;
    return { dir: dirCmd, throttle: throttleCmd };
  }

  /**
   * Whether a burn from orbit `el` has an ellipse's perigee to raise and nothing else: the plane is right, and the stage is in orbit already.
   * A satellite's own engine is left out: on 22 N it burns for revolutions, and its passes are paced by the whole velocity to be gained. Not so
   * where it goes on with a raise whose stage was lost (`takenOver`), some minutes of it: three satellites of 75 to 214 kg ran dry there.
   */
  private onlyRaisesPerigee(b: BurnPlan, el: OrbitalElements): boolean {
    const pe = b.kind === 'shapeAtApoapsis' ? b.targetPeriapsis : undefined;
    return (!this.sim.vehicle.active?.spec.isSpacecraft || this.takenOver) && pe !== undefined && pe < el.apoapsisAlt - 50e3 && el.periapsisAlt > 120e3 && el.periapsisAlt < pe - apsisTolerance(pe)
      && Math.abs(el.i - (b.targetInclination ?? el.i)) < 0.5 * INCLINATION_TOLERANCE;
  }

  /**
   * What such a burn has left to gain, and the way to push: along the path, the speed this orbit lacks here of the one with its perigee raised,
   * and across it what the plane asks, up to a fifth of that (2 % more propellant): near the highest latitude a tenth of a degree of inclination
   * is a turn of several degrees about the radius, and Electron's kick stage ran dry on it to 700 x 1200 km at 39.21 deg. The whole velocity to
   * be gained (`desiredVelocity`) holds the radial speed as well that a stage has minutes away from the apoapsis, and Electron's kick stage spent
   * two or three times the propellant of the raise on cancelling that. A circle keeps the whole of it, which leaves it rounder; so does a burn
   * with the plane still to turn.
   */
  private perigeeRaise(b: BurnPlan, at: { r: Vec3; v: Vec3 }, el: OrbitalElements, vDes: Vec3): { dir: Vec3; dv: number } {
    const speed = norm(at.v), normal = normalize(cross(at.r, at.v));
    const dv = Math.max(0, visViva(norm(at.r), R_EARTH + (el.apoapsisAlt + b.targetPeriapsis!) / 2) - speed);
    const side = Math.max(-0.2 * dv, Math.min(0.2 * dv, dot(vDes, normal)));
    return { dv, dir: normalize(addScaled(scale(at.v, Math.max(1, dv) / speed), normal, side)) };
  }

  /** The direction a burn lights in at its own ignition point `at`; `fallback` when nothing says. */
  burnAttitude(burn: BurnPlan, at: { r: Vec3; v: Vec3 }, fallback: Vec3): Vec3 {
    if (this.rigidAim?.burn === burn) return this.rigidAim.direction;
    const vAt = norm(at.v) > 1 ? normalize(at.v) : fallback;
    if (burn.kind === 'raiseApoapsis') return burn.lowering ? scale(vAt, -1) : vAt;
    // A six-DOF stage turns to the plane the burn will fly (`startBurn`): turned to another, 7 to 12 degrees off it on a transfer orbit
    // whose apoapsis is away from the node, it lit minutes late and spent on that second turn the gas its last burns needed. The point
    // mass, which turns for nothing, keeps the attitude its recorded flights were flown with.
    const plane = this.sim.rigidRuntime ? this.nodeKeepingPlane(burn, at) ?? undefined : undefined;
    const vDes = desiredVelocity(at.r, at.v, burn.kind, burn.targetApoapsis, burn.targetPeriapsis, burn.targetInclination, plane), dv = sub(vDes, at.v);
    const el = elementsFromState(at.r, at.v);
    if (this.onlyRaisesPerigee(burn, el)) return this.perigeeRaise(burn, at, el, vDes).dir;
    return norm(dv) > 0.01 ? normalize(dv) : fallback;
  }

  /**
   * How long before its ignition at `time` the stack turns to a burn's attitude, s: `BURN_PREORIENT_TIME`, or longer for a
   * six-DOF stage so short of attitude gas that it does better to turn slowly. A turn costs gas as its rate: two of 21 and 15
   * degrees flown as fast as the gas allowed, with minutes in hand, took 14 of the 20 kg Falcon 9's second stage had left, and
   * the last burn of a flight to a high orbit then waited for an attitude the stage could no longer reach. Such a stage goes
   * as slowly as its time allows (`coastRate`).
   */
  private planTurn(burn: BurnPlan, at: { r: Vec3; v: Vec3 }, time: number): void {
    this.preorientS = BURN_PREORIENT_TIME;
    this.turnRate = this.pathRate = Infinity;
    const runtime = this.sim.rigidRuntime, snapshot = runtime?.snapshot, s = this.sim.state;
    if (!runtime || !snapshot) return;
    const easy = runtime.turnRate(snapshot, EASY_SHARE), acceleration = runtime.coastArrestRate(snapshot, 1);
    const asked = (angle: number): number => Math.min(runtime.controlGains.attitudeGain.y * angle, Math.sqrt(acceleration * angle));
    if (easy >= asked(Math.PI)) return;
    // The nose follows the velocity until the turn begins, so the turn is from the velocity then, or from where the nose is now when it begins at once.
    const to = this.burnAttitude(burn, at, s.dir), left = time - s.t;
    const angleFrom = (before: number): number => angleBetween(to, before < left
      ? propagateCoast(this.sim.earth, s, s.t, left - before, { forecast: true })?.v ?? s.dir : s.dir);
    let angle = angleFrom(BURN_PREORIENT_TIME);
    const behind = angleBetween(s.dir, s.v);
    if (easy >= asked(Math.max(angle, behind))) return;
    // Along the path: as fast as the path turns, and by up to half of that slower or faster, or what it takes to meet it in a third of the time
    // left. Counted from standing still, the limit sent a stage that a short burn had left ahead of its path (Falcon Heavy to 500 km, 8 degrees)
    // back to meet it and round again, on 12 of its last 14 kg of gas: it fell behind and met its last burn 80 degrees off.
    const path = Math.max(norm(pathSwing(s)), norm(pathSwing(at))), follow = Math.max(path / 2, CATCH_UP * behind / Math.max(1, left));
    // The path itself brings the nose to a burn along it, and the stage has only its slow swing to stop. Turning there ahead and waiting costs a turn of
    // 15 degrees on a low orbit, or, begun half an orbit ahead at the rate the gas allows, one of 180 degrees that never ends (Falcon Heavy to 500 km).
    if (angleFrom(0) < ALONG_PATH) {
      this.preorientS = ALONG_PATH_LEAD_S;
      this.turnRate = path + follow;
      this.pathRate = follow;
      return;
    }
    // The earlier the start the further the velocity still has to swing: the start is moved back until the turn fits, or to now.
    let lead = BURN_PREORIENT_TIME;
    for (let i = 0; i < 6; i++) {
      const turn = Math.min(left, TURN_MARGIN * angle / easy + TURN_SETTLE_S);
      if (turn <= lead) break;
      angle = angleFrom(lead = turn);
    }
    const rate = Math.max(easy / 2, TURN_MARGIN * angle / Math.max(1, Math.min(left, lead) - TURN_SETTLE_S));
    if (rate > runtime.turnRate(snapshot, FULL_SHARE)) return;
    this.preorientS = lead;
    this.turnRate = rate;
    this.pathRate = follow;
  }

  /** The fastest the stage turns on its way to the scheduled burn, rad/s; Infinity when only its gas limits it. */
  coastRate(): number {
    const s = this.sim.state;
    if (s.status !== 'coast' || !(s.nextBurnTime > s.t)) return Infinity;
    const left = s.nextBurnTime - s.t;
    return left < this.preorientS ? this.turnRate : this.pathRate < Infinity ? Math.max(this.pathRate, CATCH_UP * angleBetween(s.dir, s.v) / left) : Infinity;
  }

  /** The rate `coastRate` is counted from, rad/s: the swing of the path a stage short of gas follows, zero in its turn to a burn. */
  coastSwing(): Vec3 {
    const s = this.sim.state;
    return this.coastRate() < Infinity && s.nextBurnTime - s.t >= this.preorientS ? pathSwing(s) : v3();
  }

  /**
   * Attitude during a coast: prograde, or the next burn's attitude once it is
   * close. Null when the six-DOF forecast failed and the mission has been ended.
   */
  coastCommand(): Vec3 | null {
    const s = this.sim.state;
    let dirCmd = norm(s.v) > 1 ? normalize(s.v) : s.dir;
    const nb = s.currentBurn;
    if (nb && s.nextBurnTime > s.t && s.nextBurnTime - s.t < this.preorientS) {
      // Point at the attitude the burn needs AT ITS OWN IGNITION POINT, not at
      // the one it would need here (audit item B6, review follow-up).
      //
      // `desiredVelocity` for a shaping burn means "make the radius I am at
      // now the apoapsis", so evaluating it minutes short of the apoapsis
      // describes a different orbit and returns a nearly RADIAL correction.
      // Measured on vulcan/iss/50: 240 s out the pre-orient asked for 166 m/s
      // at 96° to the velocity vector, the stack dutifully turned there, and
      // at ignition the burn wanted 9 m/s at 178° — which a 3°/s slew cannot
      // cover in the 0.7 s such a trim lasts. The impulse went in almost
      // radially, moved the periapsis 6 km instead of 25, the "passed the
      // minimum" clause ended the burn, and the re-planner scheduled the same
      // trim one revolution later, five times over, until the flight ran out
      // of horizon. Propagating to the ignition point first is the whole fix:
      // attitude is an inertial quantity, so the direction computed there is
      // the one to hold now.
      const at = this.rigidForecastAt(nb, s.nextBurnTime);
      if (!at) { this.failRigidOrbitPrediction(); return null; }
      dirCmd = this.burnAttitude(nb, at, dirCmd);
    }
    return dirCmd;
  }

  /**
   * An aimed burn (six-DOF, and the point mass since plan S20-WL's group (c)) counts the impulse actually delivered along its direction,
   * also what the operator gives it by hand: taken back, it has only the rest to fly.
   */
  accountDeliveredDv(propulsionECI: Vec3, burning: boolean, dt: number): void {
    const s = this.sim.state;
    if ((this.sim.rigidRuntime?.command.mode ?? 'auto') !== 'auto') {
      if (burning && this.rigidAim && this.rigidAim.burn === s.currentBurn) {
        this.rigidAim = { ...this.rigidAim, requiredDv: Math.max(0, this.rigidAim.requiredDv - dot(propulsionECI, this.rigidAim.direction) * dt) };
      }
    } else if (this.rigidTransfer && this.burnIgnited && burning && this.rigidTransfer.burn === s.currentBurn) {
      this.rigidTransfer.deliveredDv += dot(propulsionECI, this.rigidTransfer.direction) * dt;
      s.burnDvRemaining = Math.max(0, this.rigidTransfer.requiredDv - this.rigidTransfer.deliveredDv);
    }
  }
}
