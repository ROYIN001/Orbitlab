/** Flight adapter: commands request torque; only physical wrenches change state. */
import type { DynamicsConfig } from '../../types';
import { atmosphere } from '../atmosphere';
import { dispersedWind, type AirDispersion } from '../dispersion';
import { DEG, G0, OMEGA_EARTH } from '../constants';
import { AIR_TOP, MSIS_FROM, type FlightEarth } from '../flight-earth';
import { add, cross, dot, norm, normalize, scale, sub, v3, type Vec3 } from '../vec3';
import { allocateEngineGimbals, allocateRcs, createEngineStates, engineWrench, stepEngineActuators, stepRcs, type EngineActuatorSpec, type EngineActuatorState, type RcsThrusterSpec } from './actuators';
import { aerodynamicWrench, staticAeroMoment, windVelocityECI, type WindScenario } from './aero';
import { attitudeControl, rateControl, type ControlDemand, type ControlGains, type ControlTrace } from './control';
import { STEERS_TO_THE_STOPS, type LimitsSet } from './control-config';
import { encodeLoopLimits, type AttitudeLoopTelemetry } from './loop';
import { linearise, type LinearModel } from './linear';
import { integrateRigidStep, rigidDerivative, type RigidState } from './integrator';
import { matVecMul, quatFromAxisAngle, quatFromBasis, quatInverseRotate, quatMultiply, quatRotate, type Mat3, type Quat } from './math';
import { attitudeTestDuration, attitudeTestOffset, validateAttitudeTestSpec, type AttitudeTestRecord, type AttitudeTestSpec } from './attitude-test';
import { NavigationSystem, type NavigationOptions } from '../nav/navigation';
import { ControlFaults } from './faults';
import type { ControlFaultOptions } from './fault-config';
import type { RigidVehicleSnapshot } from './mass';
import { RIGID_MODEL_VERSION } from './config';
import { fuelAwareCoastRates, rcsImpulseEfficiencies } from './pointing';
import { FlexBody, type FlexOptions } from './flex';
import { allocateSurfaces, stepSurfaces, surfaceAuthority, surfaceFlow, surfaceNeutralMoment, surfaceWrench, type SurfaceFlow } from './surfaces';
import { cloneWindProfile, type RigidCommand, type RigidTelemetry } from './telemetry';

export type SnapshotProvider = (elapsed: number, consumed: Readonly<Record<string, number>>) => RigidVehicleSnapshot;
/** How often the flown vehicle's attitude loop is linearised (roadmap G04), s. */
export const LINEARISE_EVERY_S = 0.5;
/** A side-effect-free evaluation of a step's model (G04's linearisation). */
interface LinearProbe { engineStates?: unknown; extraMomentBody?: Vec3 }
export interface RigidRuntimeOptions {
  /**
   * The flight's Earth: the body flies its field (EGM2008 to degree and order 20) and reads its heights on WGS-84,
   * each at the evaluation's own time on the runtime's clock, which is the flight's (plan S20-WL, group (c): J2,
   * and the base's geodesy with no turn, before)
   */
  earth: FlightEarth;
  /** Internal RK step only; command/actuator/RCS cadence remains the outer step. */
  integrationStepS?: number;
  /** Maximum inertia-difference interval; bounded by outer dt/4, independent of RK refinement. */
  derivativeStepS?: number;
  /** Reduced point-exit model is a sensitivity comparison, not exact internal-flow dynamics. */
  massFlowModel?: 'quasiSteady' | 'reducedFlux';
  /** Explicit sensitivity override; never mutate shared flight gains. */
  controlGains?: ControlGains;
  /** Slosh, bending and the notch filter (roadmap P05). Absent or all off: the rigid body. */
  flex?: FlexOptions;
  /** Record the attitude loop's decisions in the telemetry (roadmap G03); reads the loop, never changes it. */
  recordLoop?: boolean;
  /** E04: the weight of the aerodynamic feed-forward, 0–1; absent, 1 (the gimbals are asked for M − M_aero). */
  feedForward?: number;
  /** E04: false when the pitch–yaw gains were set by hand, which P05's flexible-vehicle cap then leaves alone. */
  capPitchYawGains?: boolean;
  /** E04: the rate and acceleration limits that the mission sets itself; one of `STEERS_TO_THE_STOPS` flies those and no other. */
  limitsSet?: LimitsSet;
  /** G02: inertial navigation aided by GNSS and a star tracker; the autopilot then flies on its estimate (in this `earth`). */
  navigation?: Omit<NavigationOptions, 'earth'>;
  /** G08: failures of the control system and the FDIR; absent, nothing fails. */
  faults?: ControlFaultOptions;
  /**
   * Shape engine-off pointing to the cold gas left (`fuelAwareCoastRates`) at
   * any height. The vehicle's own orbital coasts always are; a returning stage
   * that has to turn round on a few tens of kilograms of gas between its burns
   * asks for it.
   */
  fuelAwareCoast?: boolean;
  /** G05: a Monte Carlo run's air — the density over the standard atmosphere's, a steady wind and gust phase over the mission's. */
  air?: AirDispersion;
}
export interface RigidAccelerations {
  propulsionECI: Vec3;
  aerodynamicECI: Vec3;
  gravityECI: Vec3;
}

/** Reduced point-exit angular-flow comparison. Positions are relative to CG,
 * outward mass rates are positive. This omits arbitrary internal fluid motion
 * and finite exit disks; it is not a general open-system dynamics formula. */
export function pointExitFlowMoment(inertiaRate: Mat3, omega: Vec3,
  exits: readonly { positionRelativeCg: Vec3; massFlowKgS: number }[]): Vec3 {
  if (!inertiaRate.every(Number.isFinite) || ![omega.x, omega.y, omega.z].every(Number.isFinite)) throw new RangeError('Invalid angular-flow input');
  let moment = scale(matVecMul(inertiaRate, omega), -1);
  for (const exit of exits) {
    if (!Number.isFinite(exit.massFlowKgS) || exit.massFlowKgS < 0 || ![exit.positionRelativeCg.x, exit.positionRelativeCg.y, exit.positionRelativeCg.z].every(Number.isFinite)) throw new RangeError('Invalid point-exit flow');
    moment = sub(moment, scale(cross(exit.positionRelativeCg, cross(omega, exit.positionRelativeCg)), exit.massFlowKgS));
  }
  return moment;
}
/** What a jet at full thrust turns the vehicle with about its centre of mass, as the controller counts it: a jet of a named couple about that couple's axis alone. */
function jetMoment(jet: RcsThrusterSpec, cg: Vec3): Vec3 {
  const moment = scale(cross(sub(jet.positionBody, cg), normalize(jet.directionBody)), jet.maxThrust);
  return jet.couple ? v3(jet.couple === 'x' ? moment.x : 0, jet.couple === 'y' ? moment.y : 0, jet.couple === 'z' ? moment.z : 0) : moment;
}
/**
 * G02: the jets' rate deadband, in multiples of the 1σ white noise of the rate the navigation reads.
 * A gyro's white noise reads as rate, and the rate loop turns it into moment (a tactical gyro's
 * 0.05°/√h is about 0.008°/s at 100 Hz, some hundreds of N·m on a second stage). Nozzles only
 * jitter on it; proportional jets would spend the stage's gas on it in a minute. So the jets fire
 * on an axis only when the rate error there stands out of that noise, like a real RCS's rate
 * deadband. 4σ: a false firing a minute or so on the three axes at 100 Hz.
 */
export const JET_RATE_DEADBAND_SIGMA = 4;
export const FLIGHT_CONTROL_GAINS: ControlGains = {
  attitudeGain: v3(1.5, 1.5, 1.5), rateGain: v3(3, 3, 3),
  maxRate: v3(8 * DEG, 5 * DEG, 5 * DEG), maxAngularAcceleration: v3(5 * DEG, 3 * DEG, 3 * DEG),
};

/** Full roll reference, including polar/parallel degeneracies. */
export function targetAttitude(nose: Vec3, sideReference: Vec3): Quat {
  const x = normalize(nose);
  let z = sub(sideReference, scale(x, dot(x, sideReference)));
  if (norm(z) < 1e-8) {
    const reference = Math.abs(x.z) < 0.8 ? v3(0, 0, 1) : v3(0, 1, 0);
    z = sub(reference, scale(x, dot(x, reference)));
  }
  z = normalize(z);
  const y = normalize(cross(z, x));
  // Cancellation in a nearly parallel projection can exceed the unchanged
  // quatFromMatrix orthogonality limit. Preserve the original valid-basis
  // arithmetic; reconstruct z only when its x projection fails that limit.
  if (Math.abs(dot(x, z)) > 1e-10) z = normalize(cross(x, y));
  return quatFromBasis(x, y, z);
}

/** Declared educational weather, ENU m/s, reproducible at any integration step. */
export function windScenario(config: DynamicsConfig): WindScenario {
  if (config.wind === 'calm') return { kind: 'calm', seed: config.seed };
  return { kind: config.wind === 'shear' ? 'shear' : 'constant',
    velocityENU: v3(8, 0, 0), referenceAltitude: 0, altitudeRangeM: [0, 12000],
    shearPerMeterENU: config.wind === 'shear' ? v3(0.001, 0.0005, 0) : v3(),
    gustAmplitudeENU: v3(2, 1, 0), gustPeriodSeconds: 12, seed: config.seed };
}

/** Throw `RangeError` for a flight command the runtime would refuse. */
export function validateRigidCommand(command: RigidCommand): void {
  if (!['auto', 'manual'].includes(command.mode) || ![command.rates.x, command.rates.y, command.rates.z, command.throttle].every(Number.isFinite)
    || command.throttle < 0 || command.throttle > 1 || Math.max(Math.abs(command.rates.x), Math.abs(command.rates.y), Math.abs(command.rates.z)) > 5 * DEG + 1e-12) {
    throw new RangeError('Invalid rigid flight command');
  }
}

/**
 * The R-7s flown on Soyuz-2.1a's accepted trim allowance (see
 * `ascentAngleLimit`): Soyuz-2.1a itself and the historical 8K71PS and 8K72K
 * (C01), the same core and strap-ons with the same chambers and verniers —
 * the lessons' `vostok8k72k` and Vostok-1's own `vostokk`. Soyuz-2.1b keeps
 * the 35 % its own results were taken at; `r7sputnik` too, for now (its
 * six-DOF kick was chosen at 35 %).
 */
const R7_TRIM_SHARE_VEHICLES: ReadonlySet<string> = new Set(['soyuz21a', 'sputnik8k71ps', 'vostok8k72k', 'vostokk']);

export class RigidRuntime {
  command: RigidCommand = { mode: 'auto', rates: v3(), throttle: 1 };
  readonly consumed: Record<string, number> = {};
  readonly wind: WindScenario;
  readonly massFlowModel: 'quasiSteady' | 'reducedFlux';
  readonly integrationStepS: number;
  readonly derivativeStepS: number;
  readonly controlGains: ControlGains;
  private readonly fuelAwareCoast: boolean;
  /** G05: the air's density over the standard atmosphere's; absent, the standard atmosphere. */
  private readonly densityFactor?: number;
  private engines = new Map<string, EngineActuatorState>();
  /** Control-surface deflections, rad, by surface id. */
  private surfaces = new Map<string, number>();
  /** The flexible body, when slosh, bending or the notch filter is modelled. */
  readonly flex?: FlexBody;
  /** Whether `step` records the attitude loop (roadmap G03). */
  readonly recordLoop: boolean;
  /** E04: the aerodynamic feed-forward's weight, and whether P05's cap applies to the pitch–yaw gains. */
  readonly feedForward: number;
  readonly capPitchYawGains: boolean;
  private readonly limitsSet?: LimitsSet;
  /** G02: the vehicle's navigation, when it flies one. */
  readonly navigation?: NavigationSystem;
  /** G08: the control system's failures and its FDIR, when the flight carries any. */
  faults?: ControlFaults;
  /** The attitude loop linearised about a recent step (roadmap G04), and when it is next due. */
  latestLinear?: LinearModel;
  private nextLinearAt = -Infinity;
  /** E04: an attitude test in flight — its offset added to the target — and its record. */
  attitudeTest?: AttitudeTestRecord;
  snapshot?: RigidVehicleSnapshot;
  /** the flight's Earth (`RigidRuntimeOptions.earth`) */
  readonly earth: FlightEarth;
  /**
   * The air's density held over the step being flown (W-L, Task 3, "Then", item 2, K2's Va1 and Da1): set by the owner
   * of the step from `heldDensity` (`sim/forces.ts`) before `step` and back to NaN after; taken in place of
   * `earth.density` where the evaluation's own height is at or above 86 km. NaN: each evaluation asks its own.
   */
  heldDensity = NaN;
  /** The fastest a coast turn may go, rad/s, whatever its gas allows: a turn costs gas as its rate (`BurnSequencer.planTurn`). */
  coastRate = Infinity;
  /** What `coastRate` is counted from, rad/s in the inertial frame: the swing of the path the stage follows, zero in a turn. */
  coastSwing: Vec3 = v3();
  constructor(config: DynamicsConfig, readonly bodyId = 'vehicle', options: RigidRuntimeOptions) {
    this.earth = options.earth;
    this.wind = dispersedWind(windScenario(config), options.air);
    this.densityFactor = options.air?.densityFactor;
    this.integrationStepS = options.integrationStepS ?? 0.01;
    if (!Number.isFinite(this.integrationStepS) || this.integrationStepS <= 0 || this.integrationStepS > 0.02) throw new RangeError('Invalid rigid integration step');
    this.derivativeStepS = options.derivativeStepS ?? 0.001;
    if (!Number.isFinite(this.derivativeStepS) || this.derivativeStepS <= 0) throw new RangeError('Invalid inertia derivative step');
    this.massFlowModel = options.massFlowModel ?? 'quasiSteady';
    if (!['quasiSteady', 'reducedFlux'].includes(this.massFlowModel)) throw new RangeError('Invalid rotational mass-flow model');
    this.fuelAwareCoast = !!options.fuelAwareCoast;
    const gains = options.controlGains ?? FLIGHT_CONTROL_GAINS;
    this.controlGains = { attitudeGain: { ...gains.attitudeGain }, rateGain: { ...gains.rateGain },
      maxRate: { ...gains.maxRate }, maxAngularAcceleration: { ...gains.maxAngularAcceleration }, responseDelayS: gains.responseDelayS,
      ...(gains.authorityShare !== undefined ? { authorityShare: gains.authorityShare } : {}) };
    this.recordLoop = options.recordLoop === true;
    this.feedForward = options.feedForward ?? 1;
    if (!(this.feedForward >= 0 && this.feedForward <= 1)) throw new RangeError('Invalid feed-forward weight');
    this.capPitchYawGains = options.capPitchYawGains ?? true;
    this.limitsSet = options.limitsSet;
    if (options.navigation) this.navigation = new NavigationSystem({ ...options.navigation, earth: options.earth });
    if (options.faults) this.enableFaults(options.faults);
    const flex = options.flex;
    if (flex && (flex.slosh || flex.bending || flex.notch)) {
      if (![flex.notchZetaZero, flex.notchZetaPole, flex.notchFrequencyScale, flex.bandwidthRatio, flex.sloshDamping, flex.bendingDamping].every(Number.isFinite)
        || flex.notchZetaZero < 0 || !(flex.notchZetaPole > 0) || !(flex.notchFrequencyScale > 0) || !(flex.bandwidthRatio > 0) || flex.sloshDamping < 0 || flex.bendingDamping < 0
        || (flex.imuStation !== undefined && !(flex.imuStation >= 0 && flex.imuStation <= 1))) throw new RangeError('Invalid flexible-body options');
      this.flex = new FlexBody({ ...flex });
    }
  }

  /**
   * Fly with other gains from now on. A ship returning belly first turns
   * slowly on its flaps and then has to swing upright in seconds on its
   * engines; one set of gains cannot do both.
   */
  setControlGains(gains: ControlGains): void {
    const own = this.controlGains;
    Object.assign(own.attitudeGain, gains.attitudeGain);
    Object.assign(own.rateGain, gains.rateGain);
    Object.assign(own.maxRate, gains.maxRate);
    Object.assign(own.maxAngularAcceleration, gains.maxAngularAcceleration);
    own.responseDelayS = gains.responseDelayS;
    own.authorityShare = gains.authorityShare;
  }

  /** G08: carry failures (from now on, for a live injection); the navigation reads its sensors through them. */
  enableFaults(options: ControlFaultOptions): ControlFaults {
    if (this.faults) return this.faults;
    this.faults = new ControlFaults(options);
    if (this.navigation) this.navigation.faults = this.faults;
    return this.faults;
  }

  setCommand(command: RigidCommand): void {
    validateRigidCommand(command);
    this.command = { ...command, rates: { ...command.rates } };
  }

  /** The wind profile, the air and the 140 km coast gate below read the height above WGS-84 at `time` (`earth.height`). */
  windAt(r: Vec3, time: number): Vec3 { return windVelocityECI(this.wind, r, this.earth.height(time, r), time); }
  airVelocity(state: Pick<RigidState, 'r' | 'v'>, time: number): Vec3 {
    return sub(sub(state.v, cross(v3(0, 0, OMEGA_EARTH), state.r)), this.windAt(state.r, time));
  }
  /** The air at `time` (plan S20-WL, group (d)): the flight's density (`earth.density`) times the Monte Carlo factor,
   * whatever its model, and the table's speed of sound at the height above WGS-84. */
  private environment(state: RigidState, time: number, snapshot: RigidVehicleSnapshot) {
    const height = this.earth.height(time, state.r), atm = atmosphere(height);
    const air = height >= MSIS_FROM && height < AIR_TOP && !Number.isNaN(this.heldDensity) ? this.heldDensity : this.earth.density(time, state.r);
    return aerodynamicWrench(snapshot.aero, { density: this.densityFactor === undefined ? air : air * this.densityFactor, speedOfSound: atm.a,
      airVelocityBody: quatInverseRotate(state.attitudeQ, this.airVelocity(state, time)),
      omegaBody: state.omegaBody, cgBody: snapshot.cg });
  }
  private specs(snapshot: RigidVehicleSnapshot): EngineActuatorSpec[] {
    return snapshot.engines.map(engine => ({ ...engine, maxThrust: engine.thrustBudgetN }));
  }

  private authority(snapshot: RigidVehicleSnapshot, dynamicPressure = 0, surfaceFlows: SurfaceFlow = 1): { center: Vec3; radius: Vec3; delay: number } {
    const center = v3(), radius = v3();
    let delay = 0;
    for (const engine of snapshot.engines) {
      const thrust = engine.thrustBudgetN, direction = normalize(engine.directionBody), arm = sub(engine.positionBody, snapshot.cg);
      const neutral = scale(cross(arm, direction), thrust);
      const derivatives = engine.gimbalAxesBody.map(axis => scale(cross(arm, cross(normalize(axis), direction)), thrust));
      if (thrust > 0 && derivatives.length && engine.maxGimbalRateRadS > 0) {
        for (const axis of ['x', 'y', 'z'] as const) {
          // Finite sin-angle authority, subtract worst axial cosine loss.
          // The two-hinge small-angle geometry receives an additional margin.
          radius[axis] += Math.max(0, Math.sin(engine.maxGimbalRad) * Math.hypot(...derivatives.map(d => d[axis]))
            - (1 - Math.cos(engine.maxGimbalRad)) * Math.abs(neutral[axis])) * (derivatives.length > 1 ? 0.95 : 1);
        }
        delay = Math.max(delay, engine.timeConstantS + engine.maxGimbalRad / engine.maxGimbalRateRadS);
      }
      center.x += neutral.x; center.y += neutral.y; center.z += neutral.z;
    }
    const positive = v3(), negative = v3();
    for (const jet of snapshot.rcsThrusters) {
      const reservoir = snapshot.rcs.find(r => r.stageId === jet.stageId);
      if (!reservoir || reservoir.initialPropellantKg <= (this.consumed[jet.stageId] ?? 0)) continue;
      const moment = jetMoment(jet, snapshot.cg);
      for (const axis of ['x', 'y', 'z'] as const) { positive[axis] += Math.max(0, moment[axis]); negative[axis] += Math.max(0, -moment[axis]); }
    }
    for (const axis of ['x', 'y', 'z'] as const) radius[axis] += Math.min(positive[axis], negative[axis]);
    if (snapshot.surfaces?.length && dynamicPressure > 0) {
      const fins = surfaceAuthority(snapshot.surfaces, dynamicPressure, snapshot.cg, surfaceFlows);
      for (const axis of ['x', 'y', 'z'] as const) radius[axis] += fins[axis];
      // A plate's trim drag is a moment the controller starts from, like an engine's offset.
      if (snapshot.surfaces.some(f => f.neutralRad)) {
        const neutral = surfaceNeutralMoment(snapshot.surfaces, dynamicPressure, surfaceFlows, snapshot.cg);
        center.x += neutral.x; center.y += neutral.y; center.z += neutral.z;
      }
      delay = Math.max(delay, ...snapshot.surfaces.map(f => f.timeConstantS + f.maxDeflectionRad / Math.max(1e-9, f.maxRateRadS)));
    }
    return { center, radius, delay };
  }

  /** The rate a coast turn that uses `share` of the gas may reach, rad/s (the slower of pitch and yaw); Infinity without thrusters or gas. */
  turnRate(snapshot: RigidVehicleSnapshot, share: number): number {
    const jets = snapshot.rcsThrusters, reservoir = snapshot.rcs.find(r => r.stageId === jets[0]?.stageId);
    const gas = reservoir ? reservoir.initialPropellantKg - (this.consumed[reservoir.stageId] ?? 0) : 0;
    if (!jets.length || !(gas > 0)) return Infinity;
    const efficiency = rcsImpulseEfficiencies(jets), inertia = Math.max(snapshot.inertia[4], snapshot.inertia[8]);
    // the budget's own balance (`fuelAwareCoastRates`): twice the rate's momentum, and the braking of the rate it has
    return share * gas * Math.min(efficiency.y, efficiency.z) / (3 * inertia);
  }

  /**
   * The angular acceleration the stage's attitude thrusters give at the
   * controller's braking share (the slower of pitch and yaw), rad/s², times
   * `seconds` — the rate they can bring to rest in that time. Infinity when the
   * stage has no thrusters with gas left; the engines do not count.
   */
  coastArrestRate(snapshot: RigidVehicleSnapshot, seconds: number): number {
    const jets = snapshot.rcsThrusters;
    const reservoir = snapshot.rcs.find(r => r.stageId === jets[0]?.stageId);
    if (!jets.length || !reservoir || reservoir.initialPropellantKg <= (this.consumed[reservoir.stageId] ?? 0)) return Infinity;
    const positive = v3(), negative = v3();
    for (const jet of jets) {
      const moment = jetMoment(jet, snapshot.cg);
      for (const axis of ['y', 'z'] as const) { positive[axis] += Math.max(0, moment[axis]); negative[axis] += Math.max(0, -moment[axis]); }
    }
    let rate = Infinity;
    (['y', 'z'] as const).forEach((axis) => {
      const row = axis === 'y' ? 1 : 2;
      const inertiaBound = Math.abs(snapshot.inertia[row * 3]) + Math.abs(snapshot.inertia[row * 3 + 1]) + Math.abs(snapshot.inertia[row * 3 + 2]);
      rate = Math.min(rate, 0.35 * Math.min(positive[axis], negative[axis]) / Math.max(1e-12, inertiaBound) * seconds);
    });
    return rate;
  }

  /** Command cone for attached ascent only; never clip aerodynamic forces.
   * Soyuz's verified reference program permits up to 65% of its conservative
   * torque radius for aerodynamic trim, leaving 35% before axis coupling.
   * Falcon retains its separately tested 35% trim/65% reserve program.
   * These are guidance margins, not changes to hardware authority. The rate
   * controller below separately uses 35% of the remaining actual torque.
   *
   * With `ceiling` false the limit is the trim torque's alone: the 15 degrees the
   * table is trusted to is a confidence ceiling, not a load limit, and at low
   * speed a wind makes a large angle at a small dynamic pressure that the torque
   * can hold, so capping it there turns the vehicle into the wind. The moment is
   * not monotone in the angle (it peaks between 43 and 82 degrees and falls
   * towards 90), so the limit is the first crossing going up in 1 degree steps,
   * refined by bisection, not a bisection over the whole range. */
  ascentAngleLimit(snapshot: RigidVehicleSnapshot, dynamicPressure: number, mach = 0, ceiling = true): number {
    if (!Number.isFinite(dynamicPressure) || dynamicPressure < 0) throw new RangeError('Invalid dynamic pressure');
    const authority = this.authority(snapshot);
    const trimShare = R7_TRIM_SHARE_VEHICLES.has(snapshot.geometry.vehicleId) ? 0.65 : 0.35;
    const margin = trimShare * Math.max(0, Math.min(authority.radius.y - Math.abs(authority.center.y), authority.radius.z - Math.abs(authority.center.z)));
    if (snapshot.aero.table) {
      // The tabulated moment is not proportional to sin α — the crossflow grows
      // with sin²α and moves the centre of pressure — so find the largest angle
      // whose static moment the trim share can hold.
      const moment = (angle: number) => staticAeroMoment(snapshot.aero, mach, dynamicPressure, angle, snapshot.cg);
      if (!ceiling) {
        if (!(dynamicPressure > 0)) return Math.PI;
        for (let k = 1; k <= 90; k++) {
          if (!(moment(k * Math.PI / 180) > margin)) continue;
          let low = (k - 1) * Math.PI / 180, high = k * Math.PI / 180;
          for (let i = 0; i < 30; i++) {
            const mid = (low + high) / 2;
            if (moment(mid) <= margin) low = mid; else high = mid;
          }
          return low;
        }
        return Math.PI;
      }
      const validAngle = snapshot.aero.validAngleRad;
      if (!(dynamicPressure > 0) || moment(validAngle) <= margin) return dynamicPressure > 0 ? validAngle : Math.PI;
      let lo = 0, hi = validAngle;
      for (let i = 0; i < 30; i++) {
        const mid = (lo + hi) / 2;
        if (moment(mid) <= margin) lo = mid; else hi = mid;
      }
      return lo;
    }
    const coefficient = snapshot.aero.normalSlopePerRad + Math.max(...snapshot.aero.cdMach.map(([, cd]) => cd), 0);
    const perSinAngle = dynamicPressure * snapshot.aero.referenceArea * coefficient * norm(sub(snapshot.aero.cpBody, snapshot.cg));
    if (!ceiling) return perSinAngle > 0 && margin < perSinAngle ? Math.asin(margin / perSinAngle) : Math.PI;
    return perSinAngle > 0 ? Math.min(snapshot.aero.validAngleRad, Math.asin(Math.min(1, margin / perSinAngle))) : Math.PI;
  }

  /** Whether this body now flies one of `STEERS_TO_THE_STOPS` on its burning strap-ons. */
  private steersToTheStops(snapshot: RigidVehicleSnapshot): boolean {
    const { vehicleId, boosters } = snapshot.geometry;
    return this.bodyId === 'vehicle' && STEERS_TO_THE_STOPS.has(vehicleId)
      && snapshot.engines.some(engine => engine.thrustBudgetN > 0 && boosters.some(b => engine.id.startsWith(`${b.id}.`)));
  }

  private scheduledGains(snapshot: RigidVehicleSnapshot, aeroMoment: Vec3, omega: Vec3, dynamicPressure = 0, surfaceFlows: SurfaceFlow = 1): ControlGains {
    const authority = this.authority(snapshot, dynamicPressure, surfaceFlows), gyro = cross(omega, matVecMul(snapshot.inertia, omega));
    const acceleration = v3(), rate = { ...this.controlGains.maxRate }, free = this.steersToTheStops(snapshot);
    (['x', 'y', 'z'] as const).forEach((axis, index) => {
      const offset = authority.center[axis] + aeroMoment[axis] - gyro[axis];
      // Symmetric braking reserve, conservative about cross-axis inertia.
      const margin = (this.controlGains.authorityShare ?? 0.35) * Math.max(0, authority.radius[axis] - Math.abs(offset));
      const inertiaBound = Math.abs(snapshot.inertia[index * 3]) + Math.abs(snapshot.inertia[index * 3 + 1]) + Math.abs(snapshot.inertia[index * 3 + 2]);
      acceleration[axis] = Math.min(this.controlGains.maxAngularAcceleration[axis], margin / Math.max(1e-12, inertiaBound));
      if (!free) return;
      // The largest error there is, half a turn, still asks for its whole rate, and that rate for its whole acceleration.
      const { attitudeGain, rateGain } = this.controlGains, whole = Math.PI * attitudeGain[axis];
      const set = this.limitsSet?.[axis === 'x' ? 'roll' : 'pitchYaw'];
      if (set?.maxRateDegS === undefined) rate[axis] = whole;
      if (set?.maxAccelerationDegS2 === undefined) acceleration[axis] = rateGain[axis] * (whole + Math.abs(omega[axis]));
    });
    return { ...this.controlGains, maxRate: rate, maxAngularAcceleration: acceleration,
      responseDelayS: Math.max(this.controlGains.responseDelayS ?? 0, authority.delay) };
  }
  /** Apply a discrete upstream ignition/failure at the current clock. Chamber
   * throttle is instantaneous in this model; gimbal angles and fuel are not. */
  synchronizeEngineBudgets(snapshot: RigidVehicleSnapshot): void {
    for (const spec of this.specs(snapshot)) {
      const current = this.engines.get(spec.id) ?? createEngineStates([spec])[0];
      this.engines.set(spec.id, { deflections: [...current.deflections], throttle: spec.maxThrust > 0 ? 1 : 0 });
    }
    this.snapshot = snapshot;
  }

  telemetry(state: RigidState, time: number, snapshot: RigidVehicleSnapshot, saturated = false, rawError = 0, loop?: AttitudeLoopTelemetry): RigidTelemetry {
    const specs = this.specs(snapshot);
    const states = specs.map(spec => this.engines.get(spec.id) ?? createEngineStates([spec])[0]);
    const wrench = engineWrench(specs, states, snapshot.cg);
    const aero = this.environment(state, time, snapshot);
    return { modelVersion: RIGID_MODEL_VERSION, dataRevision: snapshot.dataRevision,
      windProfile: cloneWindProfile(this.wind), integrationMaxStepS: Math.min(this.integrationStepS, 0.01),
      flowDerivativeMaxStepS: this.derivativeStepS,
      massFlowModel: this.massFlowModel, bodyId: this.bodyId,
      configurationId: snapshot.components.map(part => part.id).sort().join('|'),
      attitudeQ: { ...state.attitudeQ }, omegaBody: { ...state.omegaBody }, cgBody: { ...snapshot.cg },
      inertiaBody: [...snapshot.inertia] as unknown as RigidTelemetry['inertiaBody'], renderOffsetBody: sub(snapshot.activeBase, snapshot.cg),
      controlMode: this.command.mode, engineDeflections: Object.fromEntries(wrench.engines.map(e => [e.id, [...e.deflections]])),
      commandRatesBody: { ...this.command.rates }, commandThrottle: this.command.throttle,
      engineDirectionsBody: Object.fromEntries(wrench.engines.map(e => [e.id, { ...e.directionBody }])),
      engineThrottles: Object.fromEntries(specs.map((e, i) => [e.id, e.maxThrust > 0
        ? states[i].throttle * (snapshot.engines[i].upstreamThrottle ?? 1) : 0])),
      rcsPropellantKg: snapshot.rcs.reduce((sum, r) => sum + Math.max(0, r.initialPropellantKg - (this.consumed[r.stageId] ?? 0)), 0),
      ...(snapshot.surfaces?.length ? { surfaceDeflections: Object.fromEntries(snapshot.surfaces.map(f => [f.id, this.surfaces.get(f.id) ?? 0])) } : {}),
      saturated, angleOfAttack: aero.angleOfAttack, sideslip: aero.sideslip, aeroWithinEnvelope: aero.withinEnvelope,
      windECI: this.windAt(state.r, time), rawQuaternionNormError: rawError,
      ...(this.flex ? { flex: this.flex.telemetry() } : {}),
      ...(loop ? { attitudeLoop: loop } : {}),
      ...(this.faults ? { controlFaults: this.faults.record() } : {}) };
  }

  /** The attitude loop as it ran this step (roadmap G03): copies, never references into the loop. */
  private loopRecord(trace: ControlTrace, step: { target?: Quat; demand: ControlDemand; unfilteredMoment: Vec3; sensedOmega: Vec3;
    gains: ControlGains; aeroMoment: Vec3; engineMoment: Vec3; rcsMoment: Vec3; gasLimited: boolean; gimbalLimited: boolean; rcsLimited: boolean;
    specs: readonly EngineActuatorSpec[]; engineStates: readonly EngineActuatorState[]; rcsDuties: readonly number[] }): AttitudeLoopTelemetry {
    const copy = (v: Vec3): Vec3 => ({ x: v.x, y: v.y, z: v.z }), g = step.gains, notch = !!this.flex?.options.notch;
    let gimbalUse = 0;
    step.specs.forEach((spec, index) => {
      if (spec.maxGimbalRad > 0) gimbalUse = Math.max(gimbalUse, Math.hypot(...step.engineStates[index].deflections) / spec.maxGimbalRad);
    });
    return {
      ...(step.target ? { targetQ: { ...step.target } } : {}),
      ...(trace.attitudeError ? { attitudeErrorBody: copy(trace.attitudeError) } : {}),
      desiredRatesBody: copy(step.demand.desiredRates),
      sensedOmegaBody: copy(step.sensedOmega),
      angularAccelerationBody: copy(step.demand.angularAcceleration),
      momentDemandBody: copy(step.unfilteredMoment),
      ...(notch ? { momentFilteredBody: copy(step.demand.momentBody) } : {}),
      aeroMomentBody: copy(step.aeroMoment), engineMomentBody: copy(step.engineMoment), rcsMomentBody: copy(step.rcsMoment),
      gains: { attitudeGain: copy(g.attitudeGain), rateGain: copy(g.rateGain), maxRate: copy(g.maxRate),
        maxAngularAcceleration: copy(g.maxAngularAcceleration), ...(g.responseDelayS !== undefined ? { responseDelayS: g.responseDelayS } : {}) },
      limits: encodeLoopLimits(trace, { gasBudget: step.gasLimited, gimbal: step.gimbalLimited, rcs: step.rcsLimited }),
      gimbalUse: Math.min(1, gimbalUse), rcsDuty: step.rcsDuties.reduce((max, duty) => Math.max(max, duty), 0),
    };
  }

  /**
   * E04: fly an attitude test from `time` (the next step): its offset rotates the guidance target
   * about the target's own body axis, and every step records the offset and the attitude reached.
   * Only a runtime that records its loop can record the test.
   */
  startAttitudeTest(spec: AttitudeTestSpec, time: number): AttitudeTestRecord {
    if (!this.recordLoop) throw new Error('An attitude test needs the loop record');
    validateAttitudeTestSpec(spec);
    const model = this.latestLinear && time - this.latestLinear.t <= 1 ? this.latestLinear : undefined;
    this.attitudeTest = { spec: { ...spec }, startS: time, t: [], command: [], response: [], limits: [], baselineRad: 0, done: false, ...(model ? { model } : {}) };
    return this.attitudeTest;
  }

  step(time: number, state: RigidState, dt: number, noseCommand: Vec3, sideReference: Vec3, provider: SnapshotProvider) {
    if (!Number.isFinite(time) || !Number.isFinite(dt) || dt < 0) throw new RangeError('Invalid runtime time step');
    const initialConsumed = { ...this.consumed };
    const start = provider(0, initialConsumed);
    const aeroStart = this.environment(state, time, start);
    const flex = this.flex;
    const flexStart = flex?.begin(time, dt, start, aeroStart.forceBody, Math.min(this.integrationStepS, 0.01));
    // With bending, the autopilot sees what its IMU reads, not the rigid body.
    const imuCase = flex ? flex.sensed(state.attitudeQ, state.omegaBody) : state;
    // G08: the failures due strike; the IMUs read through theirs (the navigation takes them as increments).
    const faults = this.faults;
    faults?.begin(time, this.specs(start), this.engines, start.rcsThrusters, imuCase.omegaBody);
    const measured = faults ? faults.sense(dt, imuCase) : imuCase;
    // G02: with a navigation system, what the navigation makes of it.
    const sensed = this.navigation ? this.navigation.reading(time, state.r, state.v, imuCase.attitudeQ, imuCase.omegaBody) : measured;
    const fins = start.surfaces?.length ? start.surfaces : undefined;
    const finFlow = fins ? surfaceFlow(fins, quatInverseRotate(state.attitudeQ, this.airVelocity(state, time))) : 1;
    const scheduled = this.scheduledGains(start, aeroStart.momentBody, sensed.omegaBody, fins ? aeroStart.dynamicPressure : 0, finFlow);
    const gains = flex && this.capPitchYawGains ? flex.limitGains(scheduled) : scheduled;
    // G03: the trace only reads what the controller decides.
    const trace: ControlTrace | undefined = this.recordLoop ? { stoppingLimited: 0, rateLimited: 0, accelerationLimited: 0 } : undefined;
    const guided = this.command.mode === 'manual' ? undefined : targetAttitude(noseCommand, sideReference);
    // E04: an attitude test adds its offset about the target's own body axis.
    const test = this.attitudeTest && !this.attitudeTest.done && time + 1e-9 >= this.attitudeTest.startS ? this.attitudeTest : undefined;
    const offset = test ? attitudeTestOffset(test.spec, time - test.startS) : 0;
    const target = guided && test && offset !== 0
      ? quatMultiply(guided, quatFromAxisAngle({ x: v3(1, 0, 0), y: v3(0, 1, 0), z: v3(0, 0, 1) }[test.spec.axis], test.spec.sign * offset)) : guided;
    let demand = !target
      ? rateControl(this.command.rates, sensed.omegaBody, start.inertia, gains, trace)
      : attitudeControl(sensed.attitudeQ, target, sensed.omegaBody, start.inertia, gains, trace);
    if (test) {
      const tau = time - test.startS;
      if (!guided) { test.done = true; test.aborted = 'manual'; } else if (trace?.attitudeError) {
        // The attitude reached along the test's axis: the offset less the error left to it, less the error before the test.
        const error = test.spec.sign * trace.attitudeError[test.spec.axis];
        if (!test.t.length) test.baselineRad = error - offset;
        test.t.push(tau); test.command.push(offset); test.response.push(offset - error + test.baselineRad);
        const bit = 1 << { x: 0, y: 1, z: 2 }[test.spec.axis];
        test.limits.push((trace.stoppingLimited & bit ? 1 : 0) | (trace.rateLimited & bit ? 2 : 0) | (trace.accelerationLimited & bit ? 4 : 0));
        if (tau + dt >= attitudeTestDuration(test.spec) - 1e-9) test.done = true;
      }
    }
    let gasLimited = false;
    const rateBand = JET_RATE_DEADBAND_SIGMA * (this.navigation?.rateNoise ?? 0);
    const specs = this.specs(start);
    const activeStage = start.rcsThrusters[0]?.stageId;
    const reservoir = start.rcs.find(r => r.stageId === activeStage);
    const gas = reservoir ? Math.max(0, reservoir.initialPropellantKg - (this.consumed[reservoir.stageId] ?? 0)) : 0;
    const jets = gas > 0 ? start.rcsThrusters : [];
    // Orbital mission pointing shares a finite gas supply across every slew.
    // Shape the command with a braking reserve before allocating actual jets.
    // Recovery has its own guidance and is not an orbital pointing maneuver.
    // A returning stage's budget stops where its grid fins start to bite.
    if (((this.bodyId === 'vehicle' && this.earth.height(time, state.r) > 140e3)
      || (this.fuelAwareCoast && !(fins && aeroStart.dynamicPressure > 100))) && this.command.mode === 'auto'
      && specs.every(engine => engine.maxThrust === 0)) {
      // The jets leave a rate error within the gyro's noise alone (G02, below), so a slow turn asks for that much more, or it never reaches its rate.
      const swing = quatInverseRotate(sensed.attitudeQ, this.coastSwing), aside = sub(demand.desiredRates, swing);
      const limit = this.coastRate + rateBand, slow = this.bodyId === 'vehicle' && norm(aside) > limit;
      const wanted = slow ? add(swing, scale(aside, limit / norm(aside))) : demand.desiredRates;
      const budget = fuelAwareCoastRates({ requestedRatesBody: wanted, omegaBody: sensed.omegaBody, inertiaBody: start.inertia, remainingGasKg: gas, jets });
      if (budget.limited || slow) {
        demand = { ...rateControl(budget.ratesBody, sensed.omegaBody, start.inertia, gains, trace), saturated: true };
        gasLimited = true;
      }
    }
    // G08: a gain of the wrong sign, or no IMU left to close the loop on.
    if (faults) demand = faults.demand(demand);
    const unfilteredMoment = demand.momentBody;
    if (flex?.options.notch) demand = { ...demand, momentBody: flex.filterMoment(demand.momentBody) };
    const states = specs.map(spec => this.engines.get(spec.id) ?? createEngineStates([spec])[0]);
    // E04: the air's moment fed forward, at the mission's weight (the default, 1, is the moment itself).
    // (G08: with the loop open the computer cannot know the air's moment either.)
    const fedForward = faults?.openLoop ? v3() : this.feedForward === 1 ? aeroStart.momentBody : scale(aeroStart.momentBody, this.feedForward);
    const allocation = allocateEngineGimbals(specs, specs.map(e => e.maxThrust > 0 ? 1 : 0), sub(demand.momentBody, fedForward), start.cg);
    // G08: the nozzles receive what a held computer last sent, and failed ones move as they must.
    const drive = faults?.drive(specs, allocation.commands);
    const actuate = (elapsed: number) => drive ? faults!.actuate(drive, states, elapsed) : stepEngineActuators(specs, states, allocation.commands, elapsed);
    const actualStates = actuate(dt);
    const midpointStates = actuate(dt / 2);
    const engineActual = engineWrench(specs, midpointStates, start.cg);
    // The jets take what the nozzles leave, as the computer reads them (G08: a miswired nozzle reads the wrong way round).
    const believed = faults ? faults.reported(midpointStates, specs) : midpointStates;
    const engineRead = believed === midpointStates ? engineActual : engineWrench(specs, believed, start.cg);
    let residual = sub(sub(demand.momentBody, fedForward), engineRead.momentBody);
    // Grid fins take what the engines could not, before the cold gas does.
    const finStart = fins ? fins.map(f => this.surfaces.get(f.id) ?? 0) : [];
    const finCommands = fins ? allocateSurfaces(fins, residual, aeroStart.dynamicPressure, finFlow, start.cg) : [];
    const finActual = fins ? stepSurfaces(fins, finStart, finCommands, dt) : [];
    const finMidpoint = fins ? stepSurfaces(fins, finStart, finCommands, dt / 2) : [];
    if (fins) residual = sub(residual, surfaceWrench(fins, finMidpoint, aeroStart.dynamicPressure, finFlow, start.cg).momentBody);
    // G02: through a navigation system the rate is read with the gyro's noise; the jets leave an axis
    // whose rate error is within that noise to the nozzles (the loop on the truth has none to leave).
    if (rateBand > 0) {
      const error = sub(demand.desiredRates, sensed.omegaBody);
      residual = v3(Math.abs(error.x) > rateBand ? residual.x : 0, Math.abs(error.y) > rateBand ? residual.y : 0, Math.abs(error.z) > rateBand ? residual.z : 0);
    }
    // G08: the jets the FDIR has not closed off; the duty each jet really fires at.
    const usableJets = faults ? faults.usableJets(jets) : jets;
    // On a stage with its pairs at the rim only the roll nozzles push sideways, so one left without its opposite has nothing to
    // balance it: its push is let through then, or the stage could not stop a roll that way and the loop would spin it up the other.
    const lone = usableJets.length < jets.length && !!jets[0].couple;
    const rcsAllocation = allocateRcs(usableJets, residual, start.cg, Math.max(1, start.aero.referenceLength), lone ? 0 : 1);
    const duties = faults ? faults.jetDuties(jets, usableJets, rcsAllocation.duties) : undefined;
    const rcs = stepRcs(jets, duties ? duties.actual : rcsAllocation.duties, gas, dt, start.cg);
    const snapshots = new Map<number, RigidVehicleSnapshot>([[0, start]]);
    const snapshotAt = (elapsed: number): RigidVehicleSnapshot => {
      const cached = snapshots.get(elapsed);
      if (cached) return cached;
      const consumed = { ...initialConsumed };
      if (reservoir) consumed[reservoir.stageId] = (initialConsumed[reservoir.stageId] ?? 0) + rcs.consumedKg * (dt > 0 ? elapsed / dt : 0);
      const snapshot = provider(elapsed, consumed);
      snapshots.set(elapsed, snapshot);
      return snapshot;
    };
    const statesAt = (elapsed: number): EngineActuatorState[] => elapsed === dt ? actualStates : elapsed === dt / 2 ? midpointStates
      : actuate(elapsed);
    const flowMoment = (elapsed: number, snapshot: RigidVehicleSnapshot, omega: Vec3): Vec3 => {
      if (this.massFlowModel === 'quasiSteady' || dt === 0) return v3();
      // Reduced negligible/symmetric internal-motion comparison. Point exits,
      // no finite nozzle disk, slosh or arbitrary internal-fluid momentum.
      // Both inertia variation and outward angular momentum flux are required.
      // Caller must split at every discontinuous configuration/fuel event.
      const h = Math.min(this.derivativeStepS, dt / 4);
      const before = Math.max(0, elapsed - h), after = Math.min(dt, elapsed + h);
      const left = snapshotAt(before).inertia, right = snapshotAt(after).inertia;
      const derivative = right.map((value, index) => (value - left[index]) / (after - before)) as unknown as Mat3;
      const exits = snapshot.engines.map(engine => ({ positionRelativeCg: sub(engine.positionBody, snapshot.cg), massFlowKgS: engine.massFlowKgS }));
      jets.forEach((jet, index) => exits.push({ positionRelativeCg: sub(jet.positionBody, snapshot.cg), massFlowKgS: jet.maxThrust * rcs.duties[index] / (jet.isp * G0) }));
      return pointExitFlowMoment(derivative, omega, exits);
    };
    let nonGrav = v3(), accelerationsStart: RigidAccelerations | undefined;
    // `probe` (G04's linearisation only): other engine states, or an extra pure moment, and no side effects.
    const model = (at: number, trial: Readonly<RigidState>, probe?: LinearProbe) => {
      const elapsed = Math.max(0, Math.min(dt, at - time));
      const snapshot = snapshotAt(elapsed);
      const engine = engineWrench(this.specs(snapshot), (probe?.engineStates as EngineActuatorState[] | undefined) ?? statesAt(elapsed), snapshot.cg);
      // RCS duty and actual impulse are held for the control interval; update
      // moment about the trial CG without changing the reservoir a second time.
      const rcsHeld = add(rcs.wrench.momentBody, cross(sub(start.cg, snapshot.cg), rcs.wrench.forceBody));
      const rcsMoment = probe?.extraMomentBody ? add(rcsHeld, probe.extraMomentBody) : rcsHeld;
      const aero = this.environment(trial, at, snapshot);
      if (fins) {
        // The fins deflect over the interval like a gimbal; their force at the trial state's own dynamic pressure.
        const deflections = elapsed === dt ? finActual : elapsed === dt / 2 ? finMidpoint : stepSurfaces(fins, finStart, finCommands, elapsed);
        const finLoads = surfaceWrench(fins, deflections, aero.dynamicPressure,
          surfaceFlow(fins, quatInverseRotate(trial.attitudeQ, this.airVelocity(trial, at))), snapshot.cg);
        aero.forceBody = add(aero.forceBody, finLoads.forceBody);
        aero.momentBody = add(aero.momentBody, finLoads.momentBody);
      }
      if (trial.flex) {
        const gravityECI = this.earth.gravity(at, trial.r);
        const result = flex!.loads({ snapshot, attitudeQ: trial.attitudeQ, omegaBody: trial.omegaBody, flex: trial.flex, engine,
          enginePositions: this.specs(snapshot).map(spec => spec.positionBody), rcsJets: jets, rcsDuties: rcs.duties,
          rcsForceBody: rcs.wrench.forceBody, rcsMomentBody: rcsMoment, aeroForceBody: aero.forceBody, aeroMomentBody: aero.momentBody,
          gravityECI, flowMomentBody: flowMoment(elapsed, snapshot, trial.omegaBody) }, !accelerationsStart && !probe);
        const forceECI = quatRotate(trial.attitudeQ, result.forceBody);
        if (!probe) nonGrav = scale(forceECI, 1 / snapshot.mass);
        if (!accelerationsStart && !probe) accelerationsStart = {
          propulsionECI: scale(quatRotate(trial.attitudeQ, sub(result.forceBody, aero.forceBody)), 1 / snapshot.mass),
          aerodynamicECI: scale(quatRotate(trial.attitudeQ, aero.forceBody), 1 / snapshot.mass), gravityECI,
        };
        return { mass: snapshot.mass, inertiaBody: snapshot.inertia, forceECI, momentBody: result.momentBody, externalAccelerationECI: gravityECI,
          flex: { accelerationECI: result.accelerationECI, omegaDotBody: result.omegaDotBody, rates: result.rates } };
      }
      const forceECI = quatRotate(trial.attitudeQ, add(add(engine.forceBody, rcs.wrench.forceBody), aero.forceBody));
      if (!probe) nonGrav = scale(forceECI, 1 / snapshot.mass);
      const gravityECI = this.earth.gravity(at, trial.r);
      if (!accelerationsStart && !probe) accelerationsStart = {
        propulsionECI: scale(quatRotate(trial.attitudeQ, add(engine.forceBody, rcs.wrench.forceBody)), 1 / snapshot.mass),
        aerodynamicECI: scale(quatRotate(trial.attitudeQ, aero.forceBody), 1 / snapshot.mass), gravityECI,
      };
      return { mass: snapshot.mass, inertiaBody: snapshot.inertia, forceECI,
        momentBody: add(add(engine.momentBody, rcsMoment), aero.momentBody), externalAccelerationECI: gravityECI,
        massFlowMomentBody: flowMoment(elapsed, snapshot, trial.omegaBody) };
    };
    // Control targets, RCS duties and their finite impulse are chosen once above.
    // Refining only this coupled plant integration cannot change control cadence.
    // All trial snapshots/deflections retain elapsed time from the outer interval.
    const substeps = Math.max(1, Math.ceil(dt / Math.min(this.integrationStepS, 0.01)));
    const stepSize = dt / substeps;
    // With bending the flexible solution runs even with nothing to integrate (a
    // quasi-static mode), for its loads; slosh alone only while a tank sloshes.
    const initial: RigidState = flexStart && (flexStart.length || flex!.options.bending) ? { ...state, flex: flexStart } : state;
    let integratedState = initial, rawError = 0;
    for (let index = 0; index < substeps; index++) {
      const integrated = integrateRigidStep(time + index * stepSize, integratedState, stepSize, model);
      integratedState = integrated.state;
      rawError = Math.max(rawError, Math.abs(integrated.quaternionNormBeforeNormalize - 1));
    }
    // The integrator intentionally does not evaluate loads for a zero-duration
    // read. Return the same initial physical acceleration decomposition anyway.
    if (!accelerationsStart) model(time, initial);
    const end = snapshotAt(dt);
    if (flex && dt > 0) {
      flex.end(time + dt, integratedState.flex);
      const { flex: _carried, ...rigid } = integratedState;
      integratedState = rigid;
    }
    // G02: the navigation follows the IMU to the step's end, where guidance and the cut-off read it.
    if (this.navigation && dt > 0) {
      const imuEnd = flex ? flex.imuCase(integratedState.attitudeQ, integratedState.omegaBody) : integratedState;
      this.navigation.advance(time + dt, integratedState.r, integratedState.v, imuEnd.attitudeQ, imuEnd.omegaBody);
    }
    if (dt > 0) {
      // G08: the step taken; the FDIR's monitors judge it.
      if (faults && drive && duties) faults.commit(time, dt, { specs, drive, start: states, actual: actualStates, jets,
        computerDuties: duties.computer, actualDuties: duties.actual, gas: gas > 0 });
      specs.forEach((spec, i) => this.engines.set(spec.id, actualStates[i]));
      fins?.forEach((fin, i) => this.surfaces.set(fin.id, finActual[i]));
      if (reservoir) this.consumed[reservoir.stageId] = (initialConsumed[reservoir.stageId] ?? 0) + rcs.consumedKg;
    }
    this.snapshot = end;
    const remainingTorque = sub(residual, rcs.wrench.momentBody);
    const saturated = demand.saturated || norm(remainingTorque) > Math.max(1, norm(demand.momentBody) * 0.05);
    // G04: the loop linearised about this step's start, every half second.
    if (trace && dt > 0 && time + 1e-9 >= this.nextLinearAt) {
      this.nextLinearAt = (Math.floor(time / LINEARISE_EVERY_S + 1e-9) + 1) * LINEARISE_EVERY_S;
      try {
        const flexContext = flex?.linearContext() ?? { tanks: [], bending: false, imuSlope: 0 };
        const requested = sub(demand.momentBody, fedForward), throttles = specs.map(e => e.maxThrust > 0 ? 1 : 0);
        const baseMoment = engineWrench(specs, states, start.cg).momentBody;
        const axisOf = { x: v3(1, 0, 0), y: v3(0, 1, 0), z: v3(0, 0, 1) } as const;
        this.latestLinear = linearise({ time, T: dt, state: initial, hasJets: jets.length > 0,
          derivative: (trial, probe) => rigidDerivative(time, trial, (at, s) => model(at, s, probe ?? {})),
          aeroMoment: (trial) => this.environment(trial, time, start).momentBody,
          engineProbe: (axis, dM) => {
            if (!specs.some(e => e.maxThrust > 0 && e.gimbalAxesBody.length > 0)) return null;
            const moved = allocateEngineGimbals(specs, throttles, add(requested, scale(axisOf[axis], dM)), start.cg);
            const engineStates = states.map((state, i) => ({ ...state, deflections: state.deflections.map((d, j) =>
              d + (moved.commands[i].deflections[j] ?? 0) - (allocation.commands[i].deflections[j] ?? 0)) }));
            return { engineStates, momentChange: dot(sub(engineWrench(specs, engineStates, start.cg).momentBody, baseMoment), axisOf[axis]) };
          },
          tanks: flexContext.tanks, bending: flexContext.bending, imuSlope: flexContext.imuSlope,
          tau: specs.reduce((m, e) => (e.maxThrust > 0 && e.gimbalAxesBody.length > 0 ? Math.max(m, e.timeConstantS) : m), 0),
          inertia: v3(start.inertia[0], start.inertia[4], start.inertia[8]), kTheta: gains.attitudeGain, kOmega: gains.rateGain,
          ...(flexContext.notch ? { notch: flexContext.notch } : {}), ...(this.feedForward !== 1 ? { feedForward: this.feedForward } : {}) });
      } catch { /* a record only: never let the analysis stop a flight */ }
    }
    const loop = trace ? this.loopRecord(trace, { target, demand, unfilteredMoment, sensedOmega: sensed.omegaBody,
      gains, aeroMoment: aeroStart.momentBody, engineMoment: engineActual.momentBody, rcsMoment: rcs.wrench.momentBody,
      gasLimited, gimbalLimited: allocation.saturated, rcsLimited: rcsAllocation.saturated, specs, engineStates: actualStates, rcsDuties: rcs.duties }) : undefined;
    return { state: integratedState, snapshot: end, nonGrav, accelerationsStart: accelerationsStart!,
      telemetry: this.telemetry(integratedState, time + dt, end, saturated, rawError, loop) };
  }
}
