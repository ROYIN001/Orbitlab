/**
 * Launch-to-orbit simulation.
 *
 * Frame: Earth-centered inertial (ECI). The legacy point-mass model uses a
 * slew-limited thrust direction, RK4 and, above the air, the flight's one
 * coast (`propagateCoast`). Both models fly the flight's field (EGM2008 to
 * degree and order 20, `earth.gravity`; plan S20-WL, group (c)). Supported
 * six-DOF profiles integrate translation and rigid-body rotation in it,
 * finite engine/RCS wrenches and estimated aerodynamics. Guidance and control
 * use a 0.01 s clock; a smaller numerical step refines integration inside that
 * same control interval, without changing the controller's update frequency.
 *
 * This file is the flight loop: the clock, the scheduler, the integration of
 * each step and the derived state. The mission logic lives in `sim/`:
 *
 * - `sim/ascent.ts` — when the ascent cuts off, max-Q, the structural placard
 * - `sim/staging.ts` — boosters, stages, fairing and payload separation
 * - `sim/burns.ts` — the orbital burn sequence and the end of the mission
 * - `sim/debris.ts` — separated hardware and recovered boosters
 * - `sim/ship-descent.ts` — a suborbital flight's ship flying itself home
 * - `sim/failures.ts` — injected failures
 * - `sim/rigid-link.ts` — the six-DOF body behind the stages
 */
import { flightMath as Math } from '../astro/base/flight-math';
import type { MissionConfig, SatelliteSpec, VehicleSpec, GuidanceParams, DynamicsConfig } from '../types';
import type { ControlFaultSpec } from '../types';
import { siteById, type SiteExtra } from '../data/sites';
import { designedVehicle, payloadVehicle, missionVehicle, openTopVehicle } from '../data/vehicles';
import { missionSatellite } from '../data/satellites';
import { G0, MU_EARTH, R_EARTH, OMEGA_EARTH, DEG, RAD } from './constants';
import { Vec3, v3, add, addScaled, sub, scale, dot, cross, norm, normalize, slerpLimited, turnLimited, clone } from './vec3';
import { atmosphere } from './atmosphere';
import { dragCoefficient, tumblingDragCoefficient } from './aero';
import { cloneRigidTelemetry, type RigidCommand } from './rigid/telemetry';
import { RigidRuntime, type RigidRuntimeOptions } from './rigid/runtime';
import { resolveFlexOptions } from './rigid/flex';
import { resolveControl } from './rigid/control-config';
import { resolveNavigation } from './nav/config';
import { resolveControlFaults, faultSeed, validControlFaultsConfig } from './rigid/fault-config';
import { breakupLimit } from './rigid/faults';
import { dispersedVehicle, type FlightDispersion } from './dispersion';
import { configuredDispersion } from './dispersed-flight';
import { attitudeTestStub, validateAttitudeTestSpec, type AttitudeTestRecord, type AttitudeTestSpec } from './rigid/attitude-test';
import { limitAscentCommand } from './rigid/control';
import { nosePointingTarget } from './rigid/guidance-attitude';
import { ESCAPE } from './rigid/escape';
import { AeroEnvelopeEvents } from './rigid/envelope-events';
import { buildRigidVehicle } from './rigid/mass';
import { rigidContactMetrics } from './rigid/debris-runtime';
import { quatFromAxisAngle, quatInverseRotate, quatMultiply, quatNormalize, quatRotate, type Quat } from './rigid/math';
import { runningEngines } from './eom';
import { validateDynamics } from './rigid/config';
import { rk4Step } from './integrator';
import { propagateCoast } from './rigid/orbit-prediction';
import { type OrbitalElements, elementsFromState, geodeticOfEci, groundPointEci, groundVelocityEci, julianDate, planeNormal, wrapPi } from './orbital';
import { VehicleModel, StageState, engineMassFlow, type SeparatedEngine } from './vehicle';
import { AscentGuidance, planeAhead, planeNormalThrough, throttleAt } from './guidance';
import { burnAhead } from './ascent-plan';
import { ExplicitGuidance, burnProfile, explicitReady, insertionTarget } from './explicit-guidance';
import { MissionPlan, planMission, RAAN_TOLERANCE } from './mission';
import { flightEarth, defaultEarthData, padPosition, type DataRecord, type EarthData, type FlightEarth } from './flight-earth';
import { DEFAULT_GUIDANCE, guidanceForVehicle, kickDurationFor, profiledGuidance, programmeOverridden } from './defaults';
import { chronologicalEvents } from './events';
import { AscentMonitor } from './sim/ascent';
import { BurnSequencer } from './sim/burns';
import { DebrisTracker } from './sim/debris';
import { FailureInjector } from './sim/failures';
import { RigidLink } from './sim/rigid-link';
import { ShipDescent } from './sim/ship-descent';
import { LaunchEscape } from './sim/abort';
import { Rendezvous, type ToruCommand } from './sim/rendezvous';
import type { FlightAction } from './sim/actions';
import { Staging, type FairingSample } from './sim/staging';
import { heldDensity, pointMassAcceleration } from './sim/forces';
import { ApolloFlight } from './sim/apollo';
import { ASCENT_COMMAND_RATE, RIGID_STEERING_FREEZE_S, ascentCeilingBinds, TELEMETRY_CAP, TRANSIENT_DT } from './sim/constants';
import type { Debris, EventSeverity, EventState, PendingAction, SimEvent, SimState, TelemetrySample } from './sim/types';

export type { SimStatus, DescentPhase, EventSeverity, EventState, SimEvent, TelemetrySample, DebrisVisual, Debris, Losses, SimState } from './sim/types';
export { hashSeed, mulberry32 } from './sim/seed';
export { FAIRING_HEAT_FLUX_LIMIT, FAIRING_Q_LIMIT, FAIRING_ALTITUDE_FLOOR } from './sim/constants';

/**
 * Merge a vehicle's `guidanceDefaults` into a guidance set, overriding only the
 * fields the caller left at the library default. A parameter the operator (or a
 * tuning run) changed explicitly is always kept.
 *
 * The test is a value comparison, which cannot distinguish "the operator chose
 * the number that happens to be the library default" from "nobody touched it".
 * Callers that know the difference should say so instead of relying on this:
 * pass `guidanceResolved: true` (the merge is then skipped entirely) and build
 * the set with `guidanceForVehicle`, which is also what a user interface should
 * display, so that what is shown and what is flown are the same thing.
 * `runAscent` in `autotune.ts` deliberately measures whatever this merge
 * produces for the caller's own configuration, so a tuning result is never a
 * trajectory the mission will not fly.
 */
export function applyVehicleGuidanceDefaults(g: GuidanceParams, spec: VehicleSpec, model?: DynamicsConfig['model'], payloadKg?: number): GuidanceParams {
  const vd = guidanceForVehicle(spec, DEFAULT_GUIDANCE, model, payloadKg);
  const out: Record<string, unknown> = { ...g };
  for (const k of Object.keys(vd) as (keyof GuidanceParams)[]) {
    const v = vd[k];
    if (v !== undefined && out[k] === DEFAULT_GUIDANCE[k]) out[k] = v;
  }
  if (g.kickAngle !== DEFAULT_GUIDANCE.kickAngle && g.kickDuration === DEFAULT_GUIDANCE.kickDuration) out.kickDuration = kickDurationFor(vd, g.kickAngle);
  return out as unknown as GuidanceParams;
}

export class Simulation {
  readonly cfg: MissionConfig;
  readonly site: SiteExtra;
  readonly vehicleSpec: VehicleSpec;
  readonly satellite: SatelliteSpec;
  readonly plan: MissionPlan;
  readonly vehicle: VehicleModel;
  readonly guidance: AscentGuidance;
  readonly state: SimState;
  readonly events: SimEvent[] = [];
  readonly telemetry: TelemetrySample[] = [];
  /**
   * T02: the commands given to the flight while it flew, each at the step
   * boundary that took it (src/physics/sim/actions.ts): what a lesson's record
   * keeps so the instructor's copy can fly the flight again. A mission's own
   * failures are not in it: the mission document already says them.
   */
  readonly actions: FlightAction[] = [];
  private telemetryGeneration = 0;
  /** Changes when compaction rewrites existing telemetry indexes. */
  get telemetryRevision(): number { return this.telemetryGeneration; }
  /** User-facing occurrence order; `events` remains the append-only detection log. */
  get chronologicalEvents(): readonly SimEvent[] { return chronologicalEvents(this.events); }
  /**
   * @internal Take telemetry recorded by the same mission flown elsewhere —
   * the physics worker (src/session/mirror.ts) — into this never-stepped
   * shell: appended samples, or the whole buffer again after a compaction.
   */
  mirrorTelemetry(samples: readonly TelemetrySample[], reset: boolean, revision: number): void {
    if (reset) this.telemetry.length = 0;
    for (const sample of samples) this.telemetry.push(sample);
    this.telemetryGeneration = revision;
  }
  readonly debris: Debris[] = [];
  private debrisCounter = 0;
  /**
   * @internal Next identifier for a separated body. Numbered per mission, so
   * a flight's debris — and the body names its six-DOF events carry — do not
   * depend on how many missions this page, or this worker, flew before it.
   */
  nextDebrisId(): number { return ++this.debrisCounter; }
  readonly payloadMass: number;
  readonly headless: boolean;
  /**
   * E02: whether each step writes `SimState.eom` for the live equations panel. The tuner's
   * candidate flights, which nothing displays, leave it off: it is over a tenth of their time.
   */
  private readonly recordEquations: boolean;
  /**
   * G05: a Monte Carlo run's air density over the flight's own (whatever its model); absent, the flight's air as it is.
   * @internal read by the six-DOF's held coast (`sim/rigid-link.ts`), which flies the flight's drag (plan S20-WL, group (d))
   */
  readonly densityFactor?: number;
  readonly rigidRuntime?: RigidRuntime;
  private readonly rigidDt: number;
  /** RK4 sub-steps of each point-mass step, under the step's held decisions (plan S20-WL, group (k); the six-DOF has its own). */
  private readonly pointMassSubsteps: number;
  /**
   * NRLMSISE-00 asked at every stage of every step, the vehicle's and its debris's, as before K2's Va1 and Da1 (W-L,
   * Task 3, "Then", item 2); false: the density held over each undivided step from its start (`heldDensity`).
   * @internal read by the debris (`sim/debris.ts`) and the six-DOF's held coast (`sim/rigid-link.ts`)
   */
  readonly airEachStage: boolean;
  /**
   * Only the stack is flown, for a search that asks how it flies and nothing of what it has let go of: spent stages, strap-ons and
   * fairing halves stay where they were let go. Nothing of theirs acts on the stack, so its flight is the same number for number;
   * following them took a third to a half of a search's time. An escape's own bodies, a pilot on his parachutes among them, still fly.
   * @internal read by the debris (`sim/debris.ts`)
   */
  readonly stackOnly: boolean;
  private advanceRemainder = 0;
  /** The fairing's rule at the last two point-mass step ends, from which `Staging.fairingGap` lands the next on its crossing. */
  private fairingNow: FairingSample | null = null;
  private fairingBefore: FairingSample | null = null;
  private readonly aeroEnvelopeEvents = new AeroEnvelopeEvents();
  /** @internal Queued actions (ignition, separations, burns), ordered by time. */
  pending: PendingAction[] = [];
  private lastSampleT = -Infinity;
  private readonly siteR0: Vec3;
  /**
   * The pad as a unit vector in the ROTATING (Earth-fixed) frame, and the two
   * cosines that bound `groundElevation`'s fade — all constant, all computed
   * once. See `groundElevation` for why this is worth caching.
   */
  private readonly padEcef: Vec3;
  private readonly padCosNear: number;
  private readonly padCosFar: number;

  // The simulation's parts. Each owns its own state and reaches the shared
  // flight state through this object; `@internal` means "for the parts and
  // the tests", not for the user interface.
  /** @internal staging, fairing and payload separation */
  readonly staging = new Staging(this);
  /** @internal the orbital burn sequence and the end of the mission */
  readonly burns = new BurnSequencer(this);
  /** @internal separated hardware and recovered boosters */
  readonly debrisTracker = new DebrisTracker(this);
  /** @internal six-DOF body bookkeeping */
  readonly rigidLink = new RigidLink(this);
  /** @internal a suborbital flight's return to the surface */
  readonly shipDescent = new ShipDescent(this);
  /** a crewed launch's escape system and, once it has fired, the escape (roadmap G06) */
  readonly escape = new LaunchEscape(this);
  /** G07: the flight on to the station, from the spacecraft's separation */
  readonly rendezvous = new Rendezvous(this);
  /** @internal C01: Apollo's flight from the parking orbit */
  readonly apollo = new ApolloFlight(this);
  /** The six-DOF steering held through a burn's last seconds (RIGID_STEERING_FREEZE_S). */
  private frozenCommand: Vec3 | null = null;
  /** The ascent's last command as flown (after a rigid body's load relief), from which the closed loop swings it, and its time, s. */
  private steered?: { dir: Vec3; t: number };
  /** G01: PEG or IGM for the stages out of the atmosphere, when the mission flies one. */
  readonly explicitGuidance?: ExplicitGuidance;
  /** The flight's Earth: its one angle, from the flight's data (an own property, so that `{ ...sim }` keeps it). */
  readonly earth: FlightEarth;
  /** What the flight's data were: the table's and the indices' dates (the result records it, plan S20-WL 19.ข). */
  dataRecord: DataRecord;
  /** @internal ascent cut-off, max-Q, structural placard, insertion floor */
  readonly ascent: AscentMonitor;
  /** @internal injected failures */
  readonly failures: FailureInjector;
  constructor(cfgIn: MissionConfig, opts: { headless?: boolean; rigidDt?: number; rigidOptions?: Omit<RigidRuntimeOptions, 'earth'>; equations?: boolean;
    dispersion?: FlightDispersion; data?: EarthData; pointMassSubsteps?: number;
    /** a raise burn's apex asked of the field at every step, as before K2's Q (`BurnSequencer.apexOf`); default false */
    apexEveryStep?: boolean;
    /** the air asked at every stage, the vehicle's and its debris's, in both flight models, as before K2's Va1 and Da1;
     * default false */
    airEachStage?: boolean;
    /** only the stack is flown (`stackOnly`); default false */
    stackOnly?: boolean; } = {}) {
    this.headless = opts.headless ?? false;
    this.stackOnly = opts.stackOnly ?? false;
    this.burns.apexEveryStep = opts.apexEveryStep ?? false;
    this.airEachStage = opts.airEachStage ?? false;
    this.recordEquations = opts.equations ?? true;
    // G05: a Monte Carlo run — the vehicle that flies and its air dispersed; the mission is planned on the nominal ones.
    // P08: or one run of a set named by the mission, drawn the same way (absent: the nominal flight, untouched).
    const dispersion = opts.dispersion
      ?? (cfgIn.dynamics?.dispersion ? configuredDispersion(missionVehicle(cfgIn), cfgIn.dynamics.dispersion) : undefined);
    this.densityFactor = dispersion?.densityFactor;
    // the flight's Earth and its data record, formed once and first: the plan, the flight and every model that
    // evaluates the field or the air (the six-DOF runtime among them, plan S20-WL group (c)) take it
    const data = opts.data ?? defaultEarthData();
    this.earth = flightEarth(julianDate(cfgIn.launchTime), data);
    this.dataRecord = this.earth.record;
    const integrationStepS = opts.rigidDt ?? opts.rigidOptions?.integrationStepS ?? 0.01;
    if (!(integrationStepS > 0 && integrationStepS <= 0.02)) throw new RangeError('Rigid timestep must be in (0, 0.02] s');
    this.rigidDt = 0.01;
    const substeps = opts.pointMassSubsteps ?? 1;
    if (!(Number.isInteger(substeps) && substeps >= 1)) throw new RangeError('Point-mass sub-step count must be an integer of at least 1');
    this.pointMassSubsteps = substeps;
    // S02: a catalogue vehicle, or the custom one the mission carries inline
    const vehicleSpec = missionVehicle(cfgIn);
    if (cfgIn.dynamics) {
      if (!validateDynamics(cfgIn.dynamics, vehicleSpec)) throw new RangeError('Invalid dynamics configuration');
      if (cfgIn.dynamics.model === 'sixDof') {
        // Slosh, bending and the notch filter fly on the vehicle only, never on its debris.
        const flex = resolveFlexOptions(cfgIn.dynamics.flex);
        // G03: the flown vehicle records its attitude loop for the inspector (its debris do not).
        const options = { ...opts.rigidOptions, earth: this.earth, integrationStepS, recordLoop: opts.rigidOptions?.recordLoop ?? true,
          ...(dispersion ? { air: { densityFactor: dispersion.densityFactor, windENU: dispersion.windENU, windSeed: dispersion.windSeed } } : {}) };
        // E04: the mission's autopilot tuning, on the vehicle only; absent, the runtime's defaults untouched.
        const control = resolveControl(cfgIn.dynamics.control);
        const tuned = control ? { ...options, controlGains: control.gains, feedForward: control.feedForward, capPitchYawGains: control.capPitchYawGains, limitsSet: control.limitsSet } : options;
        // G02: inertial navigation, on the vehicle only.
        const navigation = resolveNavigation(cfgIn.dynamics.navigation && dispersion?.navigationSeed !== undefined
          ? { ...cfgIn.dynamics.navigation, seed: dispersion.navigationSeed } : cfgIn.dynamics.navigation, cfgIn.dynamics.seed);
        const navigated = navigation ? { ...tuned, navigation } : tuned;
        // G08: the control system's failures and its FDIR, on the vehicle only.
        const faults = resolveControlFaults(cfgIn.dynamics.controlFaults, cfgIn.dynamics.seed);
        const faulted = faults ? { ...navigated, faults } : navigated;
        this.rigidRuntime = new RigidRuntime(cfgIn.dynamics, 'vehicle', flex ? { ...faulted, flex } : faulted);
      }
    }
    // C01: a mission that names its pad (`padId`) flies from the pad itself — LC-5,
    // 14 km south of the Cape's point; Gagarin's Start, 6 km from Baikonur's —
    // and is planned from there; without one, from the site's own point
    const site = siteById(cfgIn.siteId);
    const pad = cfgIn.padId ? site.pads?.find((p) => p.id === cfgIn.padId) : undefined;
    this.site = pad ? { ...site, latitude: pad.latitude, longitude: pad.longitude } : site;
    this.vehicleSpec = designedVehicle(openTopVehicle(vehicleSpec, missionSatellite(cfgIn), cfgIn), cfgIn.guidance.design);
    // Per-vehicle guidance defaults fill in every parameter the caller left at
    // the library default, so the UI (and any caller that does not merge them
    // itself) flies each launcher with its own pitch program.
    const merged: MissionConfig = cfgIn.guidanceResolved
      ? cfgIn
      : { ...cfgIn, guidance: applyVehicleGuidanceDefaults(cfgIn.guidance, this.vehicleSpec, cfgIn.dynamics?.model, cfgIn.payloadMassOverride ?? missionSatellite(cfgIn).mass), guidanceResolved: true };
    // a payload with a profile of its own flies its programme in place of the
    // vehicle's (`VehicleSpec.crewedProfile`, `cargoShipProfile`)
    const profiled = payloadVehicle(vehicleSpec, missionSatellite(cfgIn));
    const cfg: MissionConfig = profiled === vehicleSpec ? merged
      : { ...merged, guidance: profiledGuidance(merged.guidance, vehicleSpec, profiled, cfgIn.dynamics?.model, cfgIn.payloadMassOverride ?? missionSatellite(cfgIn).mass) };
    this.cfg = cfg;
    // D06: a custom satellite flies its own engine, size and mass, as a custom vehicle its own stages
    this.satellite = missionSatellite(cfg);
    this.payloadMass = cfg.payloadMassOverride ?? this.satellite.mass;
    this.plan = planMission(cfg, this.site, this.vehicleSpec, data);
    this.vehicle = new VehicleModel(dispersion ? dispersedVehicle(this.vehicleSpec, dispersion.vehicle) : this.vehicleSpec,
      this.payloadMass, cfg.boosterRecovery, this.satellite, cfg.recoveryPlan);
    const fixedPlane = this.plan.plane ?? (this.vehicleSpec.targetPlane && this.plan.target.raan !== null && !this.plan.suborbitalAim
      ? planeNormal(this.plan.target.inclination, this.plan.target.raan) : undefined);
    // an operator's own pitch-over replaces the vehicle's stored programme
    const flown = programmeOverridden(cfg.guidance, this.vehicleSpec, cfg.dynamics?.model, this.payloadMass)
      ? { ...cfg.guidance, pitchProgram: undefined } : cfg.guidance;
    this.guidance = new AscentGuidance(flown, this.plan.azimuthRotating, this.plan.ascentInclination, this.plan.insertionAltitude, this.plan.insertionApoapsis,
      this.plan.suborbitalAim, fixedPlane);
    // G01: PEG or IGM, aimed at the same insertion orbit (orbital targets only: a suborbital flight keeps its own guidance).
    const explicit = cfgIn.dynamics?.explicitGuidance;
    if (explicit && !this.plan.suborbitalAim) {
      this.explicitGuidance = new ExplicitGuidance({ law: explicit.law, cycleS: explicit.cycleS ?? 1, earth: this.earth },
        insertionTarget(this.plan.insertionAltitude, this.plan.insertionApoapsis, this.plan.ascentInclination, (cfgIn.guidance.design?.cutoffAnomalyDeg ?? 0) * DEG),
        { periapsis: this.plan.insertionAltitude, apoapsis: Math.max(this.plan.insertionAltitude, this.plan.insertionApoapsis) });
    }
    this.ascent = new AscentMonitor(this);
    this.failures = new FailureInjector(this, cfg);

    const lat = this.site.latitude * DEG;
    const lon = this.site.longitude * DEG;
    // The clock starts at T−10 s, so the pad is where the Earth's rotation has
    // carried it by then: the sidereal angle used to place `r` must be the same
    // `theta` the state carries, or the very first frame shows the vehicle 3–5 km
    // away from its own launch pad. (`stepPrelaunch` re-derives both from
    // `earth.angle(t)` on every step, so only the seed was wrong.)
    const t0 = -10;
    const theta0 = this.earth.angle(t0);
    // The pad stands on the WGS-84 ellipsoid at its geodetic latitude and its altitude above it, where the flight's
    // own turn (the pole included) puts it (plan S20-WL, group (b)).
    this.siteR0 = groundPointEci(this.earth, t0, lat, lon, this.site.altitude);
    // Constants for `groundElevation`: the pad as an Earth-fixed unit vector
    // (the WGS-84 pad's geocentric direction, as switch W made it), and its
    // 50 km / 250 km fade radii pre-converted to cosines.
    this.padEcef = normalize(padPosition({ latitude: this.site.latitude, longitude: this.site.longitude, altitude: 0 }));
    this.padCosNear = Math.cos(50e3 / R_EARTH);
    this.padCosFar = Math.cos(250e3 / R_EARTH);
    const r = clone(this.siteR0);
    const v = groundVelocityEci(r);
    this.state = {
      // the attitude on the pad: the plumb line (group (e)), as each prelaunch step holds it
      t: t0, r, v, dir: this.earth.vertical(t0, r), status: 'prelaunch', ascentPhase: 'vertical', throttle: 0, coreThrottle: 0, boosterThrottle: 0, thrust: 0,
      mass: this.vehicle.totalMass(), q: 0, mach: 0, gLoad: 1, altitude: this.site.altitude, altitudeAGL: 0,
      airspeed: 0, speed: norm(v), downrange: 0, lat: this.site.latitude, lon: this.site.longitude,
      elements: elementsFromState(r, v), maxQ: { value: 0, t: 0, alt: 0 },
      losses: { dvThrust: 0, gravity: 0, drag: 0, steering: 0 }, currentBurn: null, burnStartTime: 0,
      burnDvRemaining: 0, burnPlaneNormal: null, nextBurnTime: -1, payloadSeparated: false, destroyed: false, liftoff: false,
      theta: theta0, pitchCmd: 90, predictedApoapsis: 0, vz: 0, note: 'countdown',
    };
    // ignition sequence for liquid first stages
    const st0 = this.vehicle.stages[0];
    const ignT = st0.spec.engine.solid ? 0 : -2.5;
    this.schedule(ignT, 'ignition0', () => {
      this.vehicle.igniteStage(st0, this.state.t);
      for (const b of st0.boosters) if ((b.spec.igniteAt ?? 0) <= 0 && !b.spec.engine.solid) this.vehicle.igniteBooster(b, this.state.t);
      // the R-7's run on the pad at intermediate levels before the main stage (`VehicleSpec.padBurnS`)
      const pad = this.vehicleSpec.padBurnS ?? 0;
      if (pad > 0 && !st0.spec.engine.solid) {
        this.vehicle.takePadRun(pad);
        this.state.mass = this.vehicle.totalMass();
      }
      this.event('evt.ignition', 'major', { stage: st0.spec.name });
    });
    // A crewed Soyuz carries its escape tower until the nominal jettison; an
    // abort clears the schedule and flies the tower itself (sim/abort.ts).
    if (this.escape.fitted && this.vehicle.fairingAttached) {
      this.vehicle.escapeTowerMass = ESCAPE.tower.mass;
      this.state.mass = this.vehicle.totalMass();
      this.schedule(ESCAPE.towerJettison, 'towerJettison', () => {
        this.vehicle.escapeTowerMass = 0;
        this.vehicle.jettisoned.tower = true;
        this.state.mass = this.vehicle.totalMass();
        this.event('evt.towerJettison', 'success', {});
      });
    }
    this.schedule(0, 'liftoff', () => {
      for (const b of st0.boosters) if ((b.spec.igniteAt ?? 0) <= 0 && !b.ignited) this.vehicle.igniteBooster(b, this.state.t);
      if (st0.spec.engine.solid && !st0.ignited) {
        this.vehicle.igniteStage(st0, 0);
        this.event('evt.ignition', 'major', { stage: st0.spec.name });
      }
      for (const b of st0.boosters) {
        if ((b.spec.igniteAt ?? 0) > 0) {
          this.schedule(b.spec.igniteAt!, 'boosterIgnite', () => {
            this.vehicle.igniteBooster(b, this.state.t);
            this.event('evt.boosterIgnition', 'major', { name: b.spec.name });
          });
        }
      }
    });
    this.failures.arm();
    if (this.rigidRuntime) this.rigidLink.holdRigidOnPad();
    this.sample();
  }

  setRigidCommand(command: RigidCommand): void {
    const runtime = this.rigidRuntime;
    if (!runtime || this.state.status === 'failed') return;
    const previous = runtime.command;
    runtime.setCommand(command); // validate before modifying telemetry or the event log
    const accepted = runtime.command;
    if (previous.mode === accepted.mode && previous.throttle === accepted.throttle
      && previous.rates.x === accepted.rates.x && previous.rates.y === accepted.rates.y && previous.rates.z === accepted.rates.z) return;
    this.actions.push({ t: this.state.t, kind: 'setRigidCommand', command: { mode: accepted.mode, rates: { ...accepted.rates }, throttle: accepted.throttle } });
    this.burns.rigidBurnForecast = null;
    const burn = this.state.currentBurn;
    if (burn && (burn.physicalApoapsis !== undefined || burn.physicalObjective !== undefined)) this.burns.handOver(burn);
    else this.burns.rigidTransfer = null;
    if (this.state.status === 'coast') this.burns.rigidCoastIntervened = true;
    if (this.state.rigid) {
      this.state.rigid.controlMode = accepted.mode;
      this.state.rigid.commandRatesBody = { ...accepted.rates };
      this.state.rigid.commandThrottle = accepted.throttle;
    }
    // Rates in ISO 1151 body axes (p, q, r; src/ui/notation.ts): the simulator's
    // x is the nose, y the belly side and z the left, so q = −ω_z and r = ω_y.
    const r = accepted.rates;
    this.event('evt.controlCommand', 'info', { mode: accepted.mode,
      rollRateRadS: r.x, pitchRateRadS: r.z === 0 ? 0 : -r.z, yawRateRadS: r.y, throttle: accepted.throttle });
  }

  /**
   * E04: fly an attitude test — a step or a doublet added to the autopilot's target about one
   * body axis — from the next step, and log it. Six-DOF, in flight, under the autopilot, and one
   * at a time; otherwise the reason it cannot start.
   */
  private reportedAttitudeTest?: AttitudeTestRecord;

  /**
   * G02: position, velocity, altitude, elements and vertical speed as guidance knows them at a
   * step's start — the navigation's, or the very same true values without one. `alt` is the radius
   * less `R_EARTH`, as the insertion orbit's apsides are counted; `height` the height above WGS-84,
   * which the air lies on (plan S20-WL, group (b), switch W's split).
   */
  private navigationView(s: SimState, alt: number, height: number, el: OrbitalElements, vz: number):
    { r: Vec3; v: Vec3; alt: number; height: number; el: OrbitalElements; vz: number } {
    const nav = this.rigidRuntime?.navigation;
    if (!nav?.aligned) return { r: s.r, v: s.v, alt, height, el, vz };
    const { r, v } = nav.estimate;
    return { r, v, alt: norm(r) - R_EARTH, height: this.earth.height(s.t, r), el: elementsFromState(r, v), vz: dot(v, normalize(r)) };
  }
  /**
   * G02: the vehicle's state as its navigation knows it — position, velocity, thrust axis, orbital
   * elements, attitude and body rate — for logic that should fly on what the vehicle knows (burn
   * planning and steering). Without navigation these are the true state's very own objects, so
   * reading them changes nothing.
   */
  knownState(): { r: Vec3; v: Vec3; dir: Vec3; elements: OrbitalElements; attitudeQ?: Quat; omegaBody?: Vec3 } {
    const s = this.state, nav = this.rigidRuntime?.navigation;
    if (!nav?.aligned) return { r: s.r, v: s.v, dir: s.dir, elements: s.elements, attitudeQ: s.rigid?.attitudeQ, omegaBody: s.rigid?.omegaBody };
    const e = nav.estimate;
    if (this.knownElements?.t !== e.t || this.knownElements.r !== e.r) this.knownElements = { t: e.t, r: e.r, elements: elementsFromState(e.r, e.v) };
    return { r: e.r, v: e.v, dir: quatRotate(e.attitudeQ, v3(1, 0, 0)), elements: this.knownElements.elements, attitudeQ: e.attitudeQ, omegaBody: nav.rate };
  }
  private knownElements?: { t: number; r: Vec3; elements: OrbitalElements };

  /** G02: the step end's position, velocity and thrust axis as the cut-off judges them (the truth's own objects without navigation). */
  private navigationEnd(r: Vec3, v: Vec3, dir: Vec3): { r: Vec3; v: Vec3; dir: Vec3 } {
    const nav = this.rigidRuntime?.navigation;
    if (!nav?.aligned) return { r, v, dir };
    const e = nav.estimate;
    return { r: e.r, v: e.v, dir: quatRotate(e.attitudeQ, v3(1, 0, 0)) };
  }
  /** G08: tell the failures which stage is flying, before a step. */
  private faultStage(): void {
    const faults = this.rigidRuntime?.faults;
    if (!faults) return;
    faults.stage = this.vehicle.activeIndex;
    faults.stageId = this.vehicle.active?.spec.id ?? '';
  }
  /** G08: after a step, the failures' and the FDIR's events, and the engines the FDIR shuts down (the others steer on). */
  private faultOutcome(): void {
    const faults = this.rigidRuntime?.faults;
    if (!faults) return;
    for (const e of faults.takeEvents()) this.event(e.key, e.severity, e.params, e.t);
    for (const { stageId, engineIndex, t } of faults.takeShutdowns()) {
      const st = this.vehicle.stages.find((x) => x.attached && x.spec.id === stageId);
      if (!st || st.shutEngines?.includes(engineIndex)) continue;
      const n = st.spec.engine.count;
      st.shutEngines = [...(st.shutEngines ?? []), engineIndex];
      st.engineFraction = Math.max(0, st.engineFraction - 1 / n);
      faults.engineShut(stageId, engineIndex);
      this.event('evt.fdirEngineShutdown', 'warn', { ...this.stageParams(st), engine: engineIndex + 1, n: Math.round(n * st.engineFraction), total: n }, t);
    }
  }
  /**
   * C01: the active stage's planned engine events that are due (`StageSpec.engineEvents`): an
   * engine shut down as the FDIR shuts one (`shutEngines`, so the six-DOF budget loses that
   * chamber and the others steer on), or a new operating point for every engine — the stage's
   * spec is replaced by one with the shifted engine, which the point mass, the six-DOF mass model
   * and the guidance all read. And the parts the stage drops on its way (`StageSpec.jettisons`), its empty tank among them
   * (`StageSpec.dropTank`).
   */
  private engineSchedule(): void {
    const st = this.vehicle.active, events = st?.spec.engineEvents ?? [];
    const tank = st?.spec.dropTank;
    if (st && tank && st.propellant <= st.spec.propellantMass - tank.propellant) {
      const { dropTank: _, ...rest } = st.spec;
      st.spec = { ...rest, dryMass: st.spec.dryMass - tank.mass };
      this.event('evt.tankSep', 'success', { ...this.stageParams(st) });
    }
    if (!st || (!events.length && !st.spec.jettisons?.length) || !st.ignited || st.cutoff || st.burnedOut) return;
    const since = this.state.t - st.ignitionTime;
    let done = st.engineEventsDone ?? 0;
    while (done < events.length && events[done].t <= since + 1e-9) {
      const e = events[done++];
      const at = st.ignitionTime + e.t;
      if (e.shutdown?.length) {
        const n = st.spec.engine.count;
        for (const i of e.shutdown) {
          if (st.shutEngines?.includes(i)) continue;
          st.shutEngines = [...(st.shutEngines ?? []), i];
          st.engineFraction = Math.max(0, st.engineFraction - 1 / n);
        }
        this.event('evt.ceco', 'info', { ...this.stageParams(st), n: Math.round(n * st.engineFraction), total: n }, at);
      }
      if (e.mixture) {
        const shifted = e.mixture.ispVac !== st.spec.engine.ispVac;
        st.spec = { ...st.spec, engine: { ...st.spec.engine, ...e.mixture } };
        // a throttle setting is no event of its own
        if (shifted) this.event('evt.mixtureShift', 'info', { ...this.stageParams(st), kn: Math.round((VehicleModel.enginesRunning(st) * st.spec.engine.thrustVac) / 1000) }, at);
      }
    }
    st.engineEventsDone = done;
    const drops = st.spec.jettisons;
    let dropped = st.jettisonsDone ?? 0;
    while (drops && dropped < drops.length && drops[dropped].t <= since + 1e-9) {
      if (drops[dropped].part === 'batteries' && !(st.engineFraction > 0)) break; // a dead engine spends none
      const j = drops[dropped++];
      if (j.part === 'interstage') {
        st.spec = { ...st.spec, dryMass: st.spec.dryMass - j.mass };
        this.vehicle.jettisoned.interstage = true;
        this.event('evt.interstageSep', 'success', { ...this.stageParams(st) }, st.ignitionTime + j.t);
      } else if (j.part === 'aftSkirt') {
        st.spec = { ...st.spec, dryMass: st.spec.dryMass - j.mass };
        this.vehicle.jettisoned.aftSkirt = true;
        this.event('evt.aftSkirtSep', 'success', { ...this.stageParams(st) }, st.ignitionTime + j.t);
      } else if (j.part === 'batteries') {
        st.spec = { ...st.spec, dryMass: st.spec.dryMass - j.mass };
        this.event('evt.batterySep', 'success', { ...this.stageParams(st), kn: Math.round((VehicleModel.enginesRunning(st) * st.spec.engine.thrustVac) / 1000) }, st.ignitionTime + j.t);
      } else {
        this.vehicle.payloadMass = Math.max(0, this.vehicle.payloadMass - j.mass);
        this.vehicle.jettisoned.tower = true;
        this.event('evt.towerJettison', 'success', {}, st.ignitionTime + j.t);
      }
    }
    st.jettisonsDone = dropped;
  }

  /**
   * G08: a failure of the control system from now on (or at its time, if later). A flight that
   * carries no failures takes them from here, with the FDIR as `fdir` says (off by default); `fdir`
   * also switches it on a flight that does. Six-DOF and flying; otherwise the reason it cannot.
   */
  injectControlFault(spec: ControlFaultSpec, fdir?: boolean): 'injected' | 'notSixDof' | 'notFlying' | 'invalid' {
    const runtime = this.rigidRuntime;
    if (!runtime) return 'notSixDof';
    if (!validControlFaultsConfig({ faults: [spec] }, { navigation: !!runtime.navigation })) return 'invalid';
    if (['failed', 'done'].includes(this.state.status) || this.state.destroyed || this.done) return 'notFlying';
    const faults = runtime.enableFaults({ faults: [], fdir: fdir === true, seed: faultSeed(this.cfg.dynamics?.seed ?? 0) });
    if (fdir !== undefined) faults.fdir = fdir;
    faults.add({ ...spec, time: Math.max(spec.time, this.state.t) });
    this.actions.push({ t: this.state.t, kind: 'injectControlFault', spec: structuredClone(spec), ...(fdir !== undefined ? { fdir } : {}) });
    return 'injected';
  }
  startAttitudeTest(spec: AttitudeTestSpec): AttitudeTestRecord | 'notSixDof' | 'notFlying' | 'manual' | 'running' {
    validateAttitudeTestSpec(spec);
    const runtime = this.rigidRuntime;
    if (!runtime || !runtime.recordLoop) return 'notSixDof';
    if (!['ascent', 'coast', 'burn', 'orbit'].includes(this.state.status) || this.state.destroyed || this.done) return 'notFlying';
    if (runtime.command.mode !== 'auto') return 'manual';
    if (runtime.attitudeTest && !runtime.attitudeTest.done) return 'running';
    const record = runtime.startAttitudeTest(spec, this.state.t);
    this.actions.push({ t: this.state.t, kind: 'startAttitudeTest', spec: { ...spec } });
    // The axis and sense in ISO 1151 body axes, as the control command's (src/ui/notation.ts).
    const iso = spec.axis === 'x' ? { axis: 'roll', sign: spec.sign } : spec.axis === 'z' ? { axis: 'pitch', sign: -spec.sign } : { axis: 'yaw', sign: spec.sign };
    this.event(spec.kind === 'doublet' ? 'evt.attitudeTestDoublet' : 'evt.attitudeTestStep', 'info',
      { testAxis: iso.axis, amplitudeDeg: +(iso.sign * spec.amplitudeRad * RAD).toFixed(2), holdS: spec.holdS });
    return record;
  }

  // ------------------------------------------------------------------ utils
  /** @internal */
  schedule(t: number, label: string, fn: () => void): void {
    this.pending.push({ t, fn, label });
    this.pending.sort((a, b) => a.t - b.t);
  }

  /** Commit due actions at the accepted clock without advancing physical time. */
  /** @internal */
  processScheduledActions(): boolean {
    if (this.isFailed() || !this.pending.length || this.pending[0].t > this.state.t + 1e-9) return false;
    const activeBefore = this.vehicle.active;
    const wasIgnited = !!activeBefore?.ignited && !activeBefore.cutoff && !activeBefore.burnedOut;
    let changed = false;
    while (!this.isFailed() && this.pending.length > 0 && this.pending[0].t <= this.state.t + 1e-9) {
      this.pending.shift()!.fn();
      changed = true;
    }
    if (changed) {
      // an action that set off an abort has handed the state to the escape
      if (this.state.status === 'abort') { this.updateDerived(); return changed; }
      if (this.state.status === 'prelaunch') {
        const thrust = this.vehicle.thrust(this.state.t, atmosphere(this.state.altitude).p, 1);
        this.state.thrust = thrust.thrust;
        this.state.throttle = thrust.burning ? 1 : 0;
        this.state.coreThrottle = thrust.coreThrottle;
        this.state.boosterThrottle = thrust.boosterThrottle;
        if (this.rigidRuntime) this.rigidLink.holdRigidOnPad();
      } else this.refreshScheduledFlightTelemetry(this.vehicle.active !== activeBefore || !wasIgnited);
      this.updateDerived();
    }
    return changed;
  }

  /** Refresh accepted operating state without a guidance tick, fuel consumption,
   * or motion. Orbital ignition still waits for the normal alignment gate. */
  private refreshScheduledFlightTelemetry(newIgnition: boolean): void {
    const s = this.state, runtime = this.rigidRuntime;
    let throttle = s.throttle;
    if (s.status === 'failed' || s.status === 'orbit') throttle = 0;
    else if (runtime?.command.mode === 'manual') throttle = runtime.command.throttle;
    else if (s.status === 'coast' || (s.status === 'burn' && !this.burns.burnIgnited)) throttle = 0;
    else if (s.status === 'ascent' && newIgnition && this.vehicle.active?.ignited) throttle = throttle || 1;
    const thrust = this.vehicle.thrust(s.t, atmosphere(s.altitude).p, throttle);
    s.thrust = thrust.thrust; s.throttle = thrust.burning ? throttle : 0;
    s.coreThrottle = thrust.coreThrottle; s.boosterThrottle = thrust.boosterThrottle;
    if (thrust.hotLevel !== undefined) s.hotThrottle = Math.min(1, thrust.hotLevel);
    else if (s.hotThrottle !== undefined) s.hotThrottle = undefined;
    if (!runtime || !s.rigid) return;
    const snapshot = buildRigidVehicle(this.vehicle, { pressure: atmosphere(s.altitude).p,
      coreThrottle: s.coreThrottle, boosterThrottle: s.boosterThrottle, hotThrottle: s.hotThrottle, time: s.t,
      payloadDiameter: this.satellite.size ? Math.max(this.satellite.size.width, this.satellite.size.depth) : undefined,
      payloadLength: this.satellite.size?.height, rcsConsumedKgByStage: runtime.consumed });
    runtime.synchronizeEngineBudgets(snapshot);
    s.rigid = runtime.telemetry({ r: s.r, v: s.v, attitudeQ: s.rigid.attitudeQ, omegaBody: s.rigid.omegaBody },
      s.t, snapshot, s.rigid.saturated, s.rigid.rawQuaternionNormError);
  }
  /**
   * Log an event. `at` overrides the timestamp for a *peak-detected* event: the
   * max-Q marker is raised when q has clearly fallen away from the peak, tens of
   * seconds after the peak itself, and stamping it with the detection time put
   * it 19 s late on the event bar (audit item B40(5)).
   */
  /** @internal */
  event(key: string, severity: EventSeverity, params?: Record<string, string | number>, at?: number): void {
    const e: SimEvent = { t: at ?? this.state.t, key, params, severity };
    this.events.push(e);
    // a command's, between steps: the flight is where it is now (one logged in a step is stamped when the step ends)
    if (!this.stepping) e.state = this.eventState();
  }

  /** Inside `step`: the events it logs are stamped with the state it ends in (`SimEvent.state`). */
  private stepping = false;

  /** Engine groups already reported running with separated flow, by stage or strap-on name and engine. */
  private separationSaid = new Set<string>();

  /**
   * An engine group running at a steady level with the flow separated inside
   * its nozzles (`ThrustResult.separated`, src/physics/nozzle.ts): a vacuum
   * engine lit low in the air, or an engine throttled deep near the ground.
   * Said once per group and flight, with where in the nozzle it separates.
   * The flight flies the separated thrust; the side loads a real nozzle then
   * sees are not modelled (no sourced criterion for what breaks it).
   */
  private reportSeparation(list: readonly SeparatedEngine[]): void {
    const active = this.vehicle.active;
    for (const sep of list) {
      const label = sep.where === 'hot' ? this.vehicle.hotStage()?.spec.name
        : sep.where === 'core' ? active?.spec.name : active?.boosters[sep.where]?.spec.name;
      const key = `${label ?? ''}|${sep.engine.name}`;
      if (this.separationSaid.has(key)) continue;
      this.separationSaid.add(key);
      this.event('evt.nozzleSeparation', 'warn', {
        stage: label ?? '', engine: sep.engine.name, at: Math.round(sep.areaRatio * 10) / 10, eps: Math.round(sep.expansionRatio),
        alt: Math.round(this.state.altitude / 100) / 10,
      });
    }
  }

  /**
   * The state an event leaves the flight in (`SimEvent.state`): now, with the
   * impulse a core already shut down still gives as it dies away added along
   * the thrust axis — the orbit a cut-off is judged on (`stepFlight`, "the
   * orbit it would leave behind once its tail-off is over") and the one the
   * flight is in when it has ended for a lesson (src/lessons/grader.ts
   * `flightEnded` waits for the tail-off). Copies: nothing here may change
   * with the state.
   */
  private eventState(): EventState {
    const s = this.state;
    const st = this.vehicle.active;
    // the vehicle's own engines drive the state only while it flies itself (not the escape's capsule, nor on the ground)
    const own = s.status !== 'abort' && s.status !== 'prelaunch' && s.status !== 'landed' && s.status !== 'failed';
    const tail = own && st && (st.cutoff || st.burnedOut)
      ? this.vehicle.tailoffDeltaV(s.t, atmosphere(Math.max(0, this.earth.height(s.t, s.r))).p, s.mass) : 0;
    return { t: s.t, r: clone(s.r), v: tail > 0 ? addScaled(s.v, s.dir, tail) : clone(s.v) };
  }

  /**
   * The `{stage}` parameter for an event about `st`.
   *
   * A stage name is the English literal from `src/data`, and the presentation
   * layer translates it by matching it against the vehicle's own stage list
   * (`stageNameByLabel`, src/ui/names.ts). The SPACECRAFT stage is the one that
   * list can never contain — `VehicleModel` synthesises it from the satellite
   * record — so its events carry `satId` as well, exactly as `evt.payloadSep`
   * does, and the UI resolves the localized name from the id. Without it a
   * Russian or Thai event log read "จุดเครื่องยนต์: Crewed spacecraft"
   * (release review 2, major #1, same family as the payload-separation event).
   */
  /** @internal */
  stageParams(st: StageState): Record<string, string | number> {
    return st.spec.isSpacecraft ? { stage: st.spec.name, satId: this.satellite.id } : { stage: st.spec.name };
  }

  /**
   * Height of the ground above the WGS-84 ellipsoid at a point, m (group (b)).
   *
   * The launch site's own elevation is the ground only near the pad (and at the
   * landing zone next to it). A booster that comes down 1500 km downrange of
   * Vostochny lands in the sea, not 250 m up (audit item B40(2)), so the
   * elevation is faded out over the first few hundred kilometres.
   */
  /** @internal */
  groundElevation(r: Vec3): number {
    const e = this.site.altitude;
    if (e === 0) return 0;
    // Great-circle distance from the pad, measured in the rotating frame: the
    // pad moves with the Earth, so an ECI comparison with its position at T−10 s
    // would put it 450 km away by T+1000 s.
    //
    // This is on the integration hot path — `updateDerived` and the impact test
    // call it every step, `stepDebris` on every debris sub-step — so it is
    // written to do as little as possible (audit item B37, review follow-up).
    // It used to go through `eciToLatLon`, which allocates a {lat, lon, alt}
    // object and costs an asin, an atan2 and a wrapPi, and then spent four more
    // trig calls plus an acos on the spherical law of cosines. What it needs is
    // one dot product against the pad's own (constant) rotating-frame unit
    // vector, and the two fade thresholds compared as COSINES so that the acos
    // is only paid inside the 50–250 km fade band — which is a few seconds of
    // any flight. Two trig calls, no allocation, no acos in the common case,
    // and the value is identical to the previous form.
    const theta = this.state.theta;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const rm = norm(r);
    if (rm < 1) return e;
    // r rotated into the Earth-fixed frame, dotted with the pad unit vector.
    const xf = r.x * ct + r.y * st;
    const yf = -r.x * st + r.y * ct;
    const cosC = (this.padEcef.x * xf + this.padEcef.y * yf + this.padEcef.z * r.z) / rm;
    if (cosC >= this.padCosNear) return e;
    if (cosC <= this.padCosFar) return 0;
    const d = R_EARTH * Math.acos(Math.max(-1, Math.min(1, cosC)));
    return e * (1 - (d - 50e3) / 200e3);
  }
  isFailed(): boolean {
    return this.state.status === 'failed';
  }
  get done(): boolean {
    if (this.state.status === 'failed') return true;
    // The engine shut down on the final cut-off is still tailing off for a
    // moment, and that impulse is part of the orbit the flight ends in.
    if (this.state.status === 'landed') return true;
    return this.state.status === 'orbit' && !this.vehicle.inTransient(this.state.t);
  }

  /** Step size the simulation would like to take next, s. */
  suggestedDt(): number {
    const s = this.state;
    let dt: number;
    switch (s.status) {
      case 'prelaunch': dt = 0.1; break;
      case 'ascent': {
        dt = s.altitude < 100e3 ? 0.1 : 0.25;
        // Near cut-off the orbit is almost circular, where a metre per second
        // moves the apoapsis by kilometres: a 0.25 s step at 40 m/s² would
        // overshoot the insertion apoapsis by 30 km, which is outside the
        // accuracy the mission is judged on. Step finely through the last
        // seconds only — and "the last seconds" is the speed still to be
        // gained, not the apoapsis: on a lofted ascent the osculating apoapsis
        // crosses the target minutes before cut-off, and a band on it put the
        // whole second half of a Soyuz ascent on 0.02 s steps (17 000 of the
        // 19 000 steps of the flight) for no accuracy at all. At the 20–40 m/s²
        // of a nearly empty upper stage, 250 m/s is the last six to twelve
        // seconds of the burn. A kick stage under 2 m/s² takes minutes over it,
        // and gains less in 0.25 s than those do in 0.02 s.
        const vh = Math.sqrt(Math.max(0, s.speed * s.speed - s.vz * s.vz));
        if (s.altitude > 100e3 && this.ascent.insertionSpeed - vh < 250 && s.thrust > 2 * s.mass) dt = 0.02;
        // C01: a backup cut-off lands on its own speed, not a step past it
        dt = Math.min(dt, Math.max(1e-3, this.ascent.overrunTimeLeft()));
        break;
      }
      case 'burn': {
        // Use the thrust the stage *can* produce, not the thrust it produced on
        // the previous step: on the first step of a burn the latter is still
        // zero from the coast, and a 0.5 s step at full thrust overshoots a
        // small trim burn by tens of m/s.
        const st = this.vehicle.active;
        const avail = st ? (st.litEngines ? VehicleModel.enginesRunning(st) * st.spec.engine.thrustVac
          : st.spec.engine.count * st.spec.engine.thrustVac * st.engineFraction) : 0;
        const aT = s.mass > 0 ? Math.max(s.thrust, avail) / s.mass : 1;
        // What is left once the tail-off is counted, which is what ends the burn.
        const tail = st ? this.vehicle.tailoffDeltaV(s.t, 0, Math.max(1, s.mass)) : 0;
        const dv = s.burnDvRemaining > 0 ? Math.max(0.01, s.burnDvRemaining - tail) : 20;
        dt = aT > 0 ? Math.max(0.01, Math.min(0.5, dv / (20 * aT))) : 0.5;
        break;
      }
      // Exo-atmospheric coasts are propagated analytically (Kepler), so a long
      // step costs no accuracy; it only has to stay short enough to resolve the
      // scheduled burn, which the pending-action clamp below takes care of.
      case 'coast': dt = s.altitude > 2000e3 ? 60 : s.altitude > 140e3 ? 10 : 0.5; break;
      case 'orbit': dt = this.apollo.active ? this.apollo.suggestedDt()
        : Math.min(30, Math.max(1, (s.elements.period || 5400) / 300)); break;
      case 'descent': {
        // Kepler above the air; the entry resolved at its speed; the flip and
        // the landing burn finely.
        const phase = this.shipDescent.phase;
        dt = phase === 'coast' ? (s.altitude > 140e3 ? 10 : 0.5)
          : phase === 'flip' || phase === 'landing' ? 0.02 : s.altitude > 40e3 ? 0.2 : 0.05;
        break;
      }
      case 'abort': dt = this.escape.suggestedDt(); break;
      case 'rendezvous': dt = this.rendezvous.suggestedDt(); break;
      case 'landed': dt = 1; break;
      default: dt = 1;
    }
    // C01: not while the sphere lies on the ground waiting for its pilot, who flies himself (crew-descent.ts)
    if (this.rigidRuntime && !this.escape.resting) {
      const held = this.rigidLink.heldCoastWindow();
      dt = held > 0 ? Math.min(dt, held) : Math.min(dt, this.rigidDt);
    }
    // An engine spinning up or tailing off is flown in short steps whatever
    // the regime: a coast or an orbit would otherwise take its whole tail-off
    // in one 10-30 s step.
    if (s.status !== 'prelaunch' && dt > TRANSIENT_DT && this.vehicle.inTransient(s.t)) dt = TRANSIENT_DT;
    // The point mass ends a step on each change known in advance (the six-DOF's 0.01 s tick lands them): plan S20-WL,
    // group (k), L. A step then starts on the instant, where the change is acted on.
    if (!this.rigidRuntime && s.status !== 'prelaunch') {
      const at = this.vehicle.nextKnownChange(s.t), gap = at - s.t;
      if (gap > 0 && gap < dt) {
        dt = gap;
        // the step ends on the instant, not a rounding short of it (a rule on the clock reads `t >= instant`)
        for (let n = 0; s.t + dt < at && n < 4; n++) dt += at - (s.t + dt);
      }
    }
    // and on the fairing's rule's next crossing (F), from where its quantities were at the last two step ends
    if (!this.rigidRuntime && s.liftoff && this.fairingNow && this.fairingBefore && this.fairingNow.t === s.t && this.vehicle.fairingAttached
      && this.fairingNow.t - this.fairingBefore.t <= 2) {
      dt = Math.min(dt, this.staging.fairingGap(this.fairingNow, this.fairingBefore));
    }
    if (this.pending.length > 0) {
      const gap = this.pending[0].t - s.t;
      if (gap > 1e-4 && gap < dt) dt = gap;
    }
    // a planned thrust step or commanded cut-off ends a step exactly
    if (s.status === 'ascent') {
      const gap = this.vehicle.nextPlannedChange(s.t) - s.t;
      if (gap > 1e-4 && gap < dt) dt = gap;
    }
    if (s.status === 'coast' && s.nextBurnTime > s.t) {
      const gap = s.nextBurnTime - s.t;
      if (gap < dt) dt = Math.max(1e-3, gap);
    }
    return dt;
  }

  /** Advance simulated time by `seconds`, bounded by `maxSteps`. */
  advance(seconds: number, maxSteps = 5000): number {
    if (this.rigidRuntime) {
      // Render frames contribute time, never fractional physics ticks. Drop
      // unserved overload rather than creating an unbounded simulation backlog.
      this.advanceRemainder += Math.max(0, seconds);
      const before = this.state.t;
      let steps = 0;
      while (this.state.status !== 'failed' && steps < maxSteps) {
        let dt = this.suggestedDt();
        // A held coast has no control ticks to keep whole: step it by what the
        // frame brought, so a slow warp still moves every frame.
        if (dt > this.rigidDt + 1e-9) dt = Math.max(this.rigidDt, Math.min(dt, this.advanceRemainder));
        if (this.advanceRemainder + 1e-10 < dt) break;
        const used = this.step(dt);
        if (!(used > 0)) break;
        this.advanceRemainder -= used;
        steps++;
      }
      if (steps >= maxSteps) this.advanceRemainder = Math.min(this.advanceRemainder, this.rigidDt);
      return this.state.t - before;
    }
    let remaining = seconds;
    let steps = 0;
    while (remaining > 1e-6 && steps < maxSteps && this.state.status !== 'failed') {
      const dt = Math.min(this.suggestedDt(), remaining);
      const used = this.step(dt);
      remaining -= used > 0 ? used : dt;
      steps++;
    }
    return seconds - remaining;
  }

  // ------------------------------------------------------------------ step
  /**
   * Fly one step of up to `dt` s; returns the time flown. The events it logs
   * are given the state it ends in (`SimEvent.state`, `eventState`).
   */
  step(dt: number, onTransition?: () => void): number {
    const from = this.events.length;
    this.stepping = true;
    try {
      return this.stepOnce(dt, onTransition);
    } finally {
      this.stepping = false;
      if (this.events.length > from) {
        const state = this.eventState();
        for (let i = from; i < this.events.length; i++) this.events[i].state ??= state;
      }
    }
  }

  private stepOnce(dt: number, onTransition?: () => void): number {
    const s = this.state;
    if (s.status === 'failed') return 0;
    // Observe already-due transitions before integrating; a recorder must never
    // label the next physical pose with the preceding action's timestamp.
    if (this.processScheduledActions()) onTransition?.();
    if (this.isFailed()) return 0;
    // an action may have changed the regime (e.g. coast -> burn): re-clamp the step
    dt = Math.min(dt, this.suggestedDt());
    // E02: written by a flight step, so no step's record outlives it.
    s.eom = undefined;

    if (s.status === 'prelaunch') this.stepPrelaunch(dt);
    // G07: docked (or kept by the station after a docking called off), the rendezvous still flies the spacecraft
    else if (s.status === 'orbit' && this.rendezvous.holding) this.rendezvous.step(dt);
    // C01: Apollo flies itself from the parking orbit on
    else if (s.status === 'orbit' && this.apollo.active) this.apollo.step(dt);
    else if (s.status === 'orbit' && !this.vehicle.inTransient(s.t)) this.stepOrbit(dt);
    else if (s.status === 'landed') this.stepLanded(dt);
    else if (s.status === 'abort') this.escape.step(dt);
    else if (s.status === 'rendezvous') this.rendezvous.step(dt);
    else dt = this.stepFlight(dt);

    this.debrisTracker.stepDebris(dt);
    s.theta = this.earth.angle(s.t);
    this.updateDerived();
    // Commit on arrival too, so pausing exactly on ignition/staging is current.
    this.processScheduledActions();
    if (this.rigidRuntime && s.liftoff) {
      const event = this.aeroEnvelopeEvents.observe(s.t, s.rigid,
        { id: 'vehicle', name: this.vehicle.active?.spec.name ?? this.satellite.name, scope: 'vehicle' });
      if (event) this.events.push(event);
      if (!this.stackOnly) for (const body of this.debris) {
        const event = this.aeroEnvelopeEvents.observe(s.t, body.rigid,
          { id: `debris-${body.id}`, name: body.name, scope: 'debris' });
        if (event) this.events.push(event);
      }
    }
    this.sample();
    return dt;
  }

  private stepPrelaunch(dt: number): void {
    const s = this.state;
    const lat = this.site.latitude * DEG;
    const lon = this.site.longitude * DEG;
    const tNew = s.t + dt;
    // consume propellant of already-running engines while held down
    const atm = atmosphere(s.altitude);
    // a first stage's flown throttle holds from the pad on
    const design = this.cfg.guidance.design, boost = design ? design.boostThrottle : this.vehicleSpec.boostThrottle, cmd = boost ? throttleAt(boost, 0) : 1;
    const thr = this.vehicle.thrust(s.t, atm.p, cmd, dt);
    if (thr.burning) this.vehicle.consume(s.t, cmd, dt);
    s.thrust = thr.thrust;
    s.throttle = thr.burning ? cmd : 0;
    if (thr.separated) this.reportSeparation(thr.separated);
    s.t = tNew;
    s.r = groundPointEci(this.earth, s.t, lat, lon, this.site.altitude);
    s.v = groundVelocityEci(s.r);
    // the attitude on the pad: the plumb line, from which the vertical rise flies on (plan S20-WL, group (e))
    s.dir = this.earth.vertical(s.t, s.r);
    s.mass = this.vehicle.totalMass();
    s.coreThrottle = thr.coreThrottle;
    s.boosterThrottle = thr.boosterThrottle;
    if (this.rigidRuntime) this.rigidLink.holdRigidOnPad();
    // Held down: the pad carries the whole weight, so the proper acceleration is
    // exactly 1 g until release (the field used to keep its initial value).
    s.gLoad = 1;
    // The release takes the step that lands on the pending `liftoff` action (plan S20-WL, group (k), H): the clock reaches T+0
    // as -1.9e-14 s, so the test has the nanosecond of slack `processScheduledActions` has for the same action.
    if (s.t >= -1e-9) {
      // Local gravity at the pad, not standard gravity: G0 is 0.09 % high at
      // Baikonur's radius and the release test is a hold-down release, not a
      // convention (audit item B40(8)). The flight's field at the WGS-84 pad,
      // as the Build's hold-down replay weighs it (design/warnings.ts; plan
      // S20-WL group (c): μ/|r|² before).
      const weight = s.mass * norm(this.earth.gravity(s.t, s.r));
      if (thr.thrust > weight) {
        s.status = 'ascent';
        s.liftoff = true;
        s.note = 'ascent';
        // `updateDerived` only refreshes the elements outside powered flight, and
        // `stepFlight` reads them at the top of the step, so seed them here.
        s.elements = elementsFromState(s.r, s.v);
        this.event('evt.liftoff', 'major', { twr: +(thr.thrust / weight).toFixed(2) });
      } else if (s.t > 3) {
        s.status = 'failed';
        // Without its own note the HUD looked up `hud.note.countdown`, which no
        // dictionary declares, and printed the key.
        s.note = 'noLiftoff';
        this.event('evt.noLiftoff', 'fail', { twr: +(thr.thrust / Math.max(1, weight)).toFixed(2) });
      }
    }
  }

  /** @internal */
  stepFlight(dt: number): number {
    const s = this.state;
    this.engineSchedule();
    const rm = norm(s.r);
    // Group (b): the air and the ground are on WGS-84 (`alt`, the height above the ellipsoid); the orbit is
    // flown in radius (`radial`, as the insertion orbit's apsides are counted).
    const radial = rm - R_EARTH;
    const alt = this.earth.height(s.t, s.r);
    // Group (d): the step's air is the flight's (`earth.density`: the table below 86 km, NRLMSISE-00 above), its speed
    // of sound and pressure the table's at the height; the Monte Carlo density factor multiplies it, whatever its model.
    const standard = atmosphere(alt);
    const air = this.earth.density(s.t, s.r);
    const atm = { ...standard, rho: this.densityFactor === undefined ? air : air * this.densityFactor };
    const omega = v3(0, 0, OMEGA_EARTH);
    const vAir = this.rigidRuntime ? this.rigidRuntime.airVelocity(s, s.t) : sub(s.v, cross(omega, s.r));
    const vAirMag = norm(vAir);
    const q = 0.5 * atm.rho * vAirMag * vAirMag;
    const mass = s.rigid ? s.mass : this.vehicle.totalMass();
    // Elements of the state at the start of the step. They were computed at the
    // end of the previous step (or by `updateDerived` when the previous step was
    // a prelaunch/orbit one), so recomputing them here would double the cost of
    // the hottest path — near cut-off the step size drops to 0.02 s.
    const el = s.elements;
    const up = normalize(s.r);
    const vz = dot(s.v, up);
    // G02: guidance and the cut-off fly on what the navigation knows (the truth without one).
    const known = this.navigationView(s, radial, alt, el, vz);

    // --- steering & throttle command
    let dirCmd = s.dir;
    let throttleCmd = 0;
    /** where a returning ship's belly is to face (`ShipDescent`) */
    let bellyCmd: Vec3 | null = null;
    /** what the ascent's law asked for, before its command's rate was held */
    let asked: Vec3 | undefined;
    let slewRate = this.cfg.guidance.slewRate * DEG;
    const active = this.vehicle.active;
    const fullThrust = this.vehicle.thrust(s.t, atm.p, 1);
    const maxAccel = this.cfg.guidance.maxAccel > 0 ? this.cfg.guidance.maxAccel : this.vehicleSpec.maxAccel;

    if (s.status === 'ascent') {
      // the plumb line where the guidance knows the vehicle to be (group (e), 2.ก): the vertical rise, the kick, a
      // stored programme and the gravity turn's floors and holds are measured from it; PEG and IGM do not read it
      const plumb = this.earth.vertical(s.t, known.r);
      // a designed ascent's one long burn (`AscentDesign.throttle`)
      const design = this.cfg.guidance.design, held = design?.throttle === undefined ? undefined : { share: design.throttle, from: design.throttleFrom };
      const cmd = this.guidance.update({
        requireDownrangeKick: !!this.rigidRuntime,
        vGround: this.rigidRuntime ? sub(known.v, cross(v3(0, 0, OMEGA_EARTH), known.r)) : undefined,
        t: s.t, r: known.r, v: known.v, vAir, altitudeAGL: known.height - this.site.altitude, altitude: known.alt, height: known.height, plumb, q,
        thrustAccelFull: fullThrust.thrustFullVac / mass, isFirstStage: (active?.index ?? 0) === 0,
        // the thrust no throttle commands (engines tailing off), at the step's start: it falls through the step, so the
        // start's value is the largest the step can hold and the limit cannot be passed by the mean
        thrustAccelTail: maxAccel > 0 ? this.vehicle.thrust(s.t, atm.p, 0).thrust / mass : 0,
        climbShare: this.vehicle.climbShare(fullThrust.thrust, atm.p), enginesLeft: this.vehicle.enginesLeft(),
        maxQThrottle: this.vehicleSpec.maxQThrottle, boostThrottle: this.vehicleSpec.boostThrottle, maxAccel, maxQPlacard: this.ascent.maxQAscent,
        burnAhead: () => burnAhead(this.vehicle, s.t, maxAccel, held), steered: this.steered?.dir, swingRate: ASCENT_COMMAND_RATE,
      });
      dirCmd = cmd.dir;
      throttleCmd = cmd.throttle;
      if (held !== undefined && active && active.index > 0 && active.index === this.vehicle.lastLauncherIndex) throttleCmd = Math.min(throttleCmd, s.t >= (held.from ?? 0) ? held.share : 1);
      s.ascentPhase = cmd.phase;
      s.pitchCmd = cmd.pitchDeg;
      s.predictedApoapsis = cmd.predictedApoapsis;
      // G01: PEG or IGM steers once a later stage is lit or the first is out of the atmosphere;
      // the standard law flies whenever it cannot (the stages left short of the target).
      const explicit = this.explicitGuidance;
      if (explicit) {
        // PEG takes the place and the speed across a plane it was given away together, and keeps the one it took over in: the leant one (`planeAhead`) is the standard
        // law's, which flies where the stages fall short, and PEG's where it takes over from it that near the plane.
        const iy = this.plan.plane ? explicit.engaged ? explicit.plane! : planeAhead(normalize(known.r), this.plan.plane) : planeNormalThrough(normalize(known.r), this.plan.ascentInclination, normalize(cross(known.r, known.v)));
        const steer = explicit.update({ t: s.t, r: known.r, v: known.v, iy, standardDir: cmd.dir, plumb, nose: this.steered?.dir, swingRate: ASCENT_COMMAND_RATE,
          ready: explicitReady({ closedLoop: cmd.phase === 'closedLoop', burning: s.thrust > 0, activeIndex: active?.index ?? 0, q, altitude: known.height }),
          profile: () => burnProfile(this.vehicle, s.t, { excludeWeakFinal: this.plan.weakFinalStage, maxAccel, last: held }) });
        for (const e of explicit.takeEvents()) this.event(e.key, e.key === 'evt.guidanceShort' || e.key === 'evt.guidanceDiverged' ? 'warn' : 'info', e.params);
        if (steer) {
          dirCmd = steer;
          s.pitchCmd = explicit.record?.pitchDeg ?? s.pitchCmd;
          if (explicit.record?.predictedApoapsis !== undefined) s.predictedApoapsis = explicit.record.predictedApoapsis;
        }
      }
      asked = dirCmd;
      // Whichever law steers takes the nose over where it was last commanded, where the load relief held it if that did,
      // and swings it no faster than ASCENT_COMMAND_RATE.
      if (cmd.planned && this.steered) {
        const most = ASCENT_COMMAND_RATE * (s.t - this.steered.t);
        dirCmd = this.cfg.guidance.design?.azimuthDeg !== undefined ? turnLimited(this.steered.dir, dirCmd, most, up) : slerpLimited(this.steered.dir, dirCmd, most);
        s.pitchCmd = Math.asin(Math.max(-1, Math.min(1, dot(dirCmd, this.explicitGuidance?.engaged ? plumb : up)))) / DEG;
      }
      this.steered = { dir: dirCmd, t: s.t };
      // C01: past a cut-off command that did not pass, the stage holds the
      // attitude it had until the backup stops it (`AscentMonitor.overrun`).
      if (this.ascent.overrun) dirCmd = this.ascent.overrun.dir;
    } else if (s.status === 'orbit') {
      // The final cut-off's tail-off: hold the attitude it was cut off in.
      dirCmd = s.dir;
      throttleCmd = 0;
    } else if (s.status === 'descent') {
      const cmd = this.shipDescent.command();
      dirCmd = cmd.nose;
      bellyCmd = cmd.belly;
      throttleCmd = cmd.throttle;
      slewRate = cmd.slewRate;
      s.ascentPhase = null;
    } else if (s.status === 'burn' && s.currentBurn) {
      const cmd = this.burns.burnCommand(fullThrust.thrustFullVac, mass, maxAccel, up);
      if (!cmd) return 0;
      dirCmd = cmd.dir;
      throttleCmd = cmd.throttle;
    } else {
      // Coast: hold prograde, but pre-point at the attitude the next burn needs
      // once it is close. The slew-rate limit is a few degrees per second, so a
      // short retrograde trim would otherwise spend its entire burn turning
      // around — and thrust the wrong way while doing it.
      const cmd = this.burns.coastCommand();
      if (!cmd) return 0;
      dirCmd = cmd;
      throttleCmd = 0;
      s.ascentPhase = null;
    }
    if (this.rigidRuntime) {
      this.rigidRuntime.coastRate = this.burns.coastRate();
      this.rigidRuntime.coastSwing = this.burns.coastSwing();
    }
    if (this.rigidRuntime?.command.mode === 'auto') {
      // Terminal steering freeze: hold the command in an orbital burn's last
      // seconds (RIGID_STEERING_FREEZE_S).
      const accel = mass > 0 ? fullThrust.thrustFullVac / mass : 0;
      const toGo = s.status === 'burn' && this.burns.burnIgnited && accel > 0 ? s.burnDvRemaining / accel : Infinity;
      if (toGo < RIGID_STEERING_FREEZE_S) dirCmd = this.frozenCommand ??= dirCmd;
      else this.frozenCommand = null;
    }
    // An engine that has just been shut down is still tailing off. Its gimbals
    // keep their authority for that second while it fades, and following a
    // guidance command that no longer has thrust to steer with swung a Falcon 9
    // stack to 1.3 °/s between MECO and separation — more than the returning
    // stage's cold-gas thrusters could take out. Hold the attitude it was shut
    // down in, as real vehicles do until separation.
    // A hot stage lit through the truss holds it too, from its ignition to the
    // separation: the R-7 holds its programmed attitude through staging.
    if (this.rigidRuntime && active && (this.vehicle.coreTailingOff(active, s.t) || this.vehicle.hotStage()) && s.status !== 'descent') dirCmd = s.dir;
    if (this.rigidRuntime?.command.mode === 'manual') throttleCmd = this.rigidRuntime.command.throttle;
    this.rigidLink.applyManualEngineCommand(active, throttleCmd);

    // --- propulsion
    // Averaged over the step: an engine spinning up or tailing off delivers the
    // same impulse whatever the step length, and `consume` takes the same mean.
    let thr = this.vehicle.thrust(s.t, atm.p, throttleCmd, dt);
    if (active && thr.burning) {
      // Both models (plan S20-WL, group (k), L; the six-DOF's alone before).
      // Liquid reference profiles: split exactly at the first propellant
      // boundary using the command actually applied in this interval. The
      // boundary is where the depletion sensor shuts the engine down, with
      // its tail-off propellant still aboard.
      // The boundary moves with the level the step flies at (the reserve is a tail-off at that flow), and a step longer
      // than the tanks hold flies a lower level than the shorter one the split leaves: it is split again on the level of
      // the step it left, until it stands (a step the tanks never limited stands at once).
      for (let pass = 0; pass < 3; pass++) {
        const dt0 = dt;
        const coreFlow = active.litEngines ? engineMassFlow(active.spec.engine) * VehicleModel.enginesRunning(active) * thr.coreThrottle
          : engineMassFlow(active.spec.engine) * active.spec.engine.count * active.engineFraction * thr.coreThrottle;
        if (coreFlow > 0 && !active.cutoff && !active.burnedOut && this.vehicle.usablePropellant(active) > 0) {
          const left = this.vehicle.usablePropellant(active) - VehicleModel.tailoffReserve(active.spec.engine, coreFlow);
          // A boundary already reached is the depletion sensor's to act on: never
          // shrink the step towards it forever.
          if (left > coreFlow * 1e-6) dt = Math.min(dt, left / coreFlow);
        }
        for (const [group, booster] of active.boosters.entries()) {
          if (!booster.attached || !booster.ignited || booster.burnedOut) continue;
          const flow = engineMassFlow(booster.spec.engine) * booster.spec.engine.count * (thr.boosterLevels[group] ?? thr.boosterThrottle);
          if (flow > 0 && this.vehicle.usableBoosterPropellant(booster) > 0) {
            const left = this.vehicle.usableBoosterPropellant(booster) - VehicleModel.tailoffReserve(booster.spec.engine, flow);
            if (left > flow * 1e-6) dt = Math.min(dt, left / flow);
          }
        }
        const hot = this.vehicle.hotStage();
        if (hot && thr.hotLevel !== undefined && !hot.cutoff && !hot.burnedOut) {
          const flow = engineMassFlow(hot.spec.engine) * VehicleModel.enginesRunning(hot) * Math.min(1, thr.hotLevel);
          const left = this.vehicle.usablePropellant(hot) - VehicleModel.tailoffReserve(hot.spec.engine, flow);
          if (flow > 0 && left > flow * 1e-6) dt = Math.min(dt, left / flow);
        }
        if (!(dt < dt0)) break;
        thr = this.vehicle.thrust(s.t, atm.p, throttleCmd, dt);
      }
    }
    // slew-limited attitude, over the step as flown: the point mass turns by the rate times the step the split left
    if (!this.rigidRuntime) s.dir = slerpLimited(s.dir, dirCmd, slewRate * dt);
    s.thrust = thr.thrust;
    if (thr.separated) this.reportSeparation(thr.separated);
    s.throttle = thr.burning ? throttleCmd : 0;
    // What the engines are really doing, as opposed to what was commanded.
    // `captureFrame` used to re-derive this from the spec — a second copy of
    // the clamping rules in `VehicleModel.thrust`, which had already dropped
    // the solid thrust profile. Recording the value the thrust model itself
    // produced is one rule instead of two.
    s.coreThrottle = thr.coreThrottle;
    s.boosterThrottle = thr.boosterThrottle;
    if (thr.hotLevel !== undefined) s.hotThrottle = Math.min(1, thr.hotLevel);
    else if (s.hotThrottle !== undefined) s.hotThrottle = undefined;

    // --- integrate
    const rigidBefore = s.rigid; // E02: the body rates and attitude at the step start
    const area = this.vehicle.frontalArea();
    const thrustAccel = thr.thrust / mass;
    // A free coast above 140 km: the flight's one coast, `propagateCoast`, in the flight's field (plan S20-WL,
    // group (c): it was a Kepler conic; the parked re-baseline's 73bf55e flew it under J2) and its air, with the
    // drag the step's closure would fly (group (d): the stack's frontal area, the slender-body curve, the density factor).
    const freeCoast = !thr.burning && alt > 140e3 && s.status !== 'ascent';
    let next: { r: Vec3; v: Vec3 };
    let coasted: { r: Vec3; v: Vec3 } | null = null;
    let rigidGLoad: number | undefined;
    let rigidAccelerations: { propulsionECI: Vec3; aerodynamicECI: Vec3; gravityECI: Vec3 } | undefined;
    const held = this.rigidRuntime && s.rigid && dt > this.rigidDt + 1e-9
      && (s.status === 'coast' || (s.status === 'descent' && this.shipDescent.phase === 'coast'))
      ? this.rigidLink.heldCoastStep(dt) : null;
    if (held) {
      next = held.state;
      s.rigid = held.telemetry;
      s.dir = quatRotate(held.state.attitudeQ, v3(1, 0, 0));
      rigidGLoad = 0;
    } else if (this.rigidRuntime && s.rigid) {
      const runtime = this.rigidRuntime;
      let loadRelief: { requestedRad: number; limitRad: number; appliedRad: number } | undefined;
      // Not between two stages, nor while the next one starts up: the limit is a share of the trim torque, so it went to nothing there, and the command,
      // left on the airflow, came back from it at ASCENT_COMMAND_RATE. Vega-C, whose first stage goes at 1.1 kPa, turned its nose down by 13° and up again.
      if (runtime.command.mode === 'auto' && s.status === 'ascent' && q > 500 && this.vehicle.inThrust(s.t)) {
        const snapshot = buildRigidVehicle(this.vehicle, { pressure: atm.p, coreThrottle: thr.coreLevel, boosterThrottle: thr.boosterThrottle, boosterThrottles: thr.boosterLevels,
          hotThrottle: thr.hotLevel, time: s.t, rcsConsumedKgByStage: runtime.consumed,
          payloadDiameter: this.satellite.size ? Math.max(this.satellite.size.width, this.satellite.size.depth) : undefined,
          payloadLength: this.satellite.size?.height });
        // Below Mach 0.3 the limit is the trim torque's alone (RIGID_CEILING_FREE_MACH).
        const requested = asked && this.steered?.dir === dirCmd ? asked : dirCmd, mach = vAirMag / atm.a, limitRad = runtime.ascentAngleLimit(snapshot, q, mach, ascentCeilingBinds(mach));
        dirCmd = limitAscentCommand(dirCmd, vAir, limitRad);
        if (this.steered) this.steered.dir = dirCmd;
        // G03: what the load relief did, for the attitude-loop inspector.
        if (runtime.recordLoop) {
          const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(normalize(a), normalize(b)))));
          loadRelief = { requestedRad: angle(requested, vAir), limitRad, appliedRad: angle(requested, dirCmd) };
        }
      }
      this.faultStage();
      // the air held over the step from its start (K2's Va1)
      runtime.heldDensity = this.airEachStage ? NaN : heldDensity(this.earth, s.t, s.r);
      const result = runtime.step(s.t, { r: s.r, v: s.v, attitudeQ: s.rigid.attitudeQ, omegaBody: s.rigid.omegaBody }, dt,
        dirCmd, s.status === 'ascent' ? this.rigidLink.rigidSide() : bellyCmd
          ?? quatRotate(nosePointingTarget(s.rigid.attitudeQ, dirCmd), v3(0, 0, 1)), (elapsed, consumed) => buildRigidVehicle(this.vehicle, {
          payloadDiameter: this.satellite.size ? Math.max(this.satellite.size.width, this.satellite.size.depth) : undefined, payloadLength: this.satellite.size?.height,
          pressure: atm.p, coreThrottle: thr.coreLevel, boosterThrottle: thr.boosterThrottle, boosterThrottles: thr.boosterLevels,
          hotThrottle: thr.hotLevel, time: s.t + elapsed,
          propellantOffsetSeconds: elapsed, rcsConsumedKgByStage: consumed }));
      runtime.heldDensity = NaN;
      next = result.state;
      s.rigid = result.telemetry;
      if (loadRelief && s.rigid.attitudeLoop) s.rigid.attitudeLoop.loadRelief = loadRelief;
      s.dir = quatRotate(result.state.attitudeQ, v3(1, 0, 0));
      rigidGLoad = norm(result.nonGrav) / G0;
      rigidAccelerations = result.accelerationsStart;
      this.burns.accountDeliveredDv(result.accelerationsStart.propulsionECI, thr.burning, dt);
      this.faultOutcome();
    } else if (freeCoast && (coasted = propagateCoast(this.earth, { r: s.r, v: s.v }, s.t, dt,
      { drag: { area, mass, densityFactor: this.densityFactor, holdAir: !this.airEachStage } }))) {
      next = coasted;
    } else if (s.status === 'descent') {
      next = rk4Step(s.t, { r: s.r, v: s.v }, dt, this.shipDescent.pointMassAcceleration(thrustAccel, s.dir, mass, thr.mdot, s.t));
    } else {
      // the point mass flies the flight's field from the pad (plan S20-WL, group (c): a central field before)
      // the air held over the undivided step from its start (K2's Va1); a step flown in sub-steps asks it at each stage
      const held = this.pointMassSubsteps === 1 && !this.airEachStage ? heldDensity(this.earth, s.t, s.r) : NaN;
      const accel = pointMassAcceleration(this.earth, thrustAccel, s.dir, mass, thr.mdot, s.t, area, undefined, this.densityFactor, held);
      // each step in `pointMassSubsteps` RK4 sub-steps under the decisions it holds (plan S20-WL, group (k)): the thrust, the
      // direction and the mass flow are the step's, the field and the air are each sub-step's own; one is a single `rk4Step`
      if (this.pointMassSubsteps === 1) next = rk4Step(s.t, { r: s.r, v: s.v }, dt, accel);
      else {
        const h = dt / this.pointMassSubsteps;
        next = { r: s.r, v: s.v };
        for (let i = 0; i < this.pointMassSubsteps; i++) next = rk4Step(s.t + i * h, next, h, accel);
      }
      // an aimed burn counts the impulse it has delivered along its direction, as six-DOF does (`BurnSequencer.rigidTransfer`;
      // plan S20-WL, group (c), from the parked re-baseline's 73bf55e)
      if (s.status === 'burn') this.burns.accountDeliveredDv(scale(s.dir, thrustAccel), thr.burning, dt);
    }
    // --- ascent losses (evaluated at step start)
    //
    // The Δv budget closes only if every term is projected on the SAME axis, and
    // the identity that defines it — d|v|/dt = a_T·v̂ − (μ/r²)(r̂·v̂) −
    // (D/m)(v̂_air·v̂) — is written in the INERTIAL frame. Measuring the steering
    // loss against the air-relative velocity below 100 km (audit item B14) mixed
    // frames: early in flight v_air is nearly vertical while v is dominated by
    // the 320–465 m/s of eastward rotation velocity, so cos α read ≈1 against
    // v_air and the budget came out 485 m/s short on a Soyuz ascent with the
    // steering loss under-reported 6×.
    const vMag = norm(s.v);
    const vHat = vMag > 1 ? scale(s.v, 1 / vMag) : s.dir;
    const dragAccel = (q * dragCoefficient(vAirMag / atm.a) * area) / mass;
    if (rigidAccelerations && s.status === 'ascent') {
      // The six-DOF budget uses the actual vector wrenches, including gimbal,
      // RCS, normal aerodynamic forces and J2. All terms share the inertial
      // velocity axis: dvThrust - steering - drag - gravity = change in speed
      // (up to quadrature and discrete-separation contributions).
      const propulsion = rigidAccelerations.propulsionECI;
      const magnitude = norm(propulsion);
      s.losses.dvThrust += magnitude * dt;
      s.losses.steering += (magnitude - dot(propulsion, vHat)) * dt;
      s.losses.gravity -= dot(rigidAccelerations.gravityECI, vHat) * dt;
      s.losses.drag -= dot(rigidAccelerations.aerodynamicECI, vHat) * dt;
    } else if (thr.burning && s.status === 'ascent') {
      const g = MU_EARTH / (rm * rm);
      s.losses.dvThrust += thrustAccel * dt;
      const sinGamma = vMag > 1 ? dot(s.v, up) / vMag : 1;
      s.losses.gravity += g * sinGamma * dt;
      const cosA = Math.max(-1, Math.min(1, dot(s.dir, vHat)));
      s.losses.steering += thrustAccel * (1 - cosA) * dt;
    }
    if (!rigidAccelerations && q > 0 && s.status === 'ascent' && vAirMag > 1) {
      // Only the component of the drag along the inertial velocity slows the
      // vehicle down; the rest turns it and is the steering term's business.
      const along = Math.max(0, dot(scale(vAir, 1 / vAirMag), vHat));
      s.losses.drag += dragAccel * along * dt;
    }
    // Proper acceleration for the g-load: thrust and drag are never
    // perpendicular — during ascent they are close to ANTI-parallel — so
    // hypot() over-reported by ~23 % (audit item B40(1)). Sum them as vectors.
    const aNonGrav = s.status === 'descent' && !rigidAccelerations
      ? add(scale(s.dir, thrustAccel), this.shipDescent.aeroAcceleration(s.r, s.v, s.dir, mass, s.t))
      : vAirMag > 1
        ? add(scale(s.dir, thrustAccel), scale(vAir, -dragAccel / vAirMag))
        : scale(s.dir, thrustAccel);
    s.gLoad = rigidGLoad ?? norm(aNonGrav) / G0;
    this.ascent.trackMaxQ(alt, vz, q);

    // E02: Newton's second law as this step solved it, for the live equations
    // panel — its terms at the step start and the step's mean acceleration.
    // Read only; nothing here feeds back into the flight.
    if (dt > 0 && this.recordEquations) {
      const hotEngines = thr.hotLevel !== undefined ? this.vehicle.hotStage() : null;
      const engines = runningEngines(active, thr.coreLevel, thr.boosterLevels, hotEngines ? { stage: hotEngines, level: thr.hotLevel! } : undefined, atm.p);
      const pointDrag = vAirMag > 0.1 && atm.rho > 0 && alt < 1000e3 ? scale(vAir, -dragAccel / vAirMag) : v3();
      s.eom = {
        t: s.t, dt, integrator: held ? 'heldCoast' : rigidAccelerations ? 'rigid' : coasted ? 'coast' : 'pointMass',
        mass, r: { ...s.r }, v: { ...s.v }, density: atm.rho, soundSpeed: atm.a, pressure: atm.p, airspeed: vAirMag,
        airVelocity: { ...vAir }, dynamicPressure: q, mach: atm.a > 0 ? vAirMag / atm.a : 0,
        thrust: thr.thrust, vacuumThrust: engines.vacuumThrust, exitArea: engines.exitArea, ...(engines.separated ? { separated: true } : {}),
        referenceArea: rigidAccelerations ? this.rigidRuntime!.snapshot?.aero.referenceArea ?? area : area,
        ...(rigidAccelerations || held || coasted ? {} : { dragCoefficient: dragCoefficient(vAirMag / atm.a) }),
        thrustAccel: rigidAccelerations ? { ...rigidAccelerations.propulsionECI } : held || coasted ? v3() : scale(s.dir, thrustAccel),
        aeroAccel: rigidAccelerations ? { ...rigidAccelerations.aerodynamicECI } : held || coasted ? v3() : pointDrag,
        // the field the step flew, at its start (plan S20-WL, group (c): the central field or J2 before)
        gravityAccel: rigidAccelerations ? { ...rigidAccelerations.gravityECI } : this.earth.gravity(s.t, s.r),
        measuredAccel: scale(sub(next.v, s.v), 1 / dt),
        speedEnd: norm(next.v), losses: { ...s.losses },
        ...(rigidBefore && s.rigid && rigidAccelerations ? { omega0: { ...rigidBefore.omegaBody }, omega1: { ...s.rigid.omegaBody },
          q0: { ...rigidBefore.attitudeQ }, q1: { ...s.rigid.attitudeQ } } : {}),
      };
    }

    // --- propellant & staging
    const stepStartTime = s.t;
    // the clock is the step's end for `consume` and the staging handlers, in both models (plan S20-WL, group (k), S): a
    // separation is timed from the burnout step's end, as the six-DOF's was
    s.r = next.r; s.v = next.v; s.t += dt;
    if (thr.burning) {
      const res = this.vehicle.consume(stepStartTime, throttleCmd, dt);
      // the stage above lights through the truss at the end of this step (`StageSpec.hotStage`)
      const lighting = res.hotIgnition;
      if (lighting) this.schedule(stepStartTime + dt, 'ignition', () => this.staging.igniteHotStage(lighting, stepStartTime + dt));
      for (const b of res.boosterBurnout) this.staging.onBoosterBurnout(b);
      if (res.coreBurnout && active) {
        // Judged on the orbit the stage leaves behind once its tail-off is over.
        const tail = this.vehicle.tailoffDeltaV(stepStartTime + dt, atm.p, this.vehicle.totalMass());
        const end = this.navigationEnd(next.r, next.v, s.dir);
        this.staging.onCoreBurnout(active, end.r, tail > 0 ? addScaled(end.v, end.dir, tail) : end.v);
      }
    }
    s.mass = this.vehicle.totalMass();

    this.ascent.reportMaxQ(q);
    // --- insertion floor. Asked BEFORE the structural placard, because the
    // whole point of it is that a stack still trying to reach orbit must be
    // stopped before it is destroyed doing so (see `abandonInsertion`).
    if (this.ascent.abandonInsertion(q, known.vz)) return dt;
    if (this.ascent.checkStructural(q)) return dt;
    if (this.checkShellLoads()) return dt;
    if (this.checkAeroBreakup(q)) return dt;
    // The fairing's rule is judged on the step's end state, in the terms the step gives the air (plan S20-WL, group (k), F):
    // the height `earth.height`, ρ = `earth.density` times the density factor, q = ½ρv² and the air speed from the
    // function the step start reads (the six-DOF's with its wind; the point mass's v − ω×r).
    if (this.vehicleSpec.fairing && s.liftoff && this.vehicle.fairingAttached) {
      const altEnd = this.earth.height(s.t, s.r);
      const airEnd = this.earth.density(s.t, s.r);
      const rhoEnd = this.densityFactor === undefined ? airEnd : airEnd * this.densityFactor;
      const airspeedEnd = norm(this.rigidRuntime ? this.rigidRuntime.airVelocity(s, s.t) : sub(s.v, cross(omega, s.r)));
      const qEnd = 0.5 * rhoEnd * airspeedEnd * airspeedEnd;
      if (!this.rigidRuntime) {
        this.fairingBefore = this.fairingNow;
        this.fairingNow = { t: s.t, alt: altEnd, heat: 0.5 * rhoEnd * Math.pow(airspeedEnd, 3), q: qEnd };
      }
      this.staging.checkFairing(altEnd, qEnd, rhoEnd, airspeedEnd);
    }

    // --- mission logic
    const el2 = elementsFromState(s.r, s.v);
    s.elements = el2;
    // A cut-off is decided on the orbit it would leave behind: the engine
    // shut down now still tails off for a moment, and on an upper stage that
    // is several metres per second — kilometres of apoapsis.
    const tailDv = s.status === 'ascent' || s.status === 'burn'
      ? this.vehicle.tailoffDeltaV(s.t, atmosphere(Math.max(0, this.earth.height(s.t, s.r))).p, s.mass) : 0;
    const judged = this.navigationEnd(s.r, s.v, s.dir);
    const elJudged = judged.r === s.r ? el2 : elementsFromState(judged.r, judged.v);
    const elCut = tailDv > 0 ? elementsFromState(judged.r, addScaled(judged.v, judged.dir, tailDv)) : elJudged;
    if (s.status === 'ascent') this.ascent.checkAscent(elCut, known.alt, known.vz);
    else if (s.status === 'coast') this.burns.checkCoast(el2);
    else if (s.status === 'burn') this.burns.checkBurn(elCut, tailDv);

    // --- ground impact / reentry
    const altNew = this.earth.height(s.t, s.r);
    let groundImpact = altNew < this.groundElevation(s.r) - 1;
    if (this.rigidRuntime?.snapshot && s.rigid && altNew - this.groundElevation(s.r) < 200) {
      const snapshot = this.rigidRuntime.snapshot;
      let radius = this.satellite.size ? Math.max(this.satellite.size.width, this.satellite.size.depth) / 2 : 1;
      for (const stage of this.vehicle.stages) if (stage.attached) {
        radius = Math.max(radius, stage.spec.diameter / 2);
        for (const booster of stage.boosters) if (booster.attached) radius = Math.max(radius, stage.spec.diameter / 2 + booster.spec.diameter);
      }
      if (this.vehicle.fairingAttached && this.vehicleSpec.fairing) radius = Math.max(radius, this.vehicleSpec.fairing.diameter / 2);
      if (this.vehicle.payloadAttached && this.vehicleSpec.exposedPayload) radius = Math.max(radius, this.vehicleSpec.exposedPayload.diameter / 2);
      const contact = rigidContactMetrics({ r: s.r, v: s.v, attitudeQ: s.rigid.attitudeQ, omegaBody: s.rigid.omegaBody },
        { ...snapshot, cg: sub(snapshot.cg, snapshot.activeBase) }, snapshot.aero.referenceLength, radius, r => this.groundElevation(r),
        this.earth, s.t);
      groundImpact = contact.clearance < -0.01;
    }
    if (s.liftoff && groundImpact && s.status === 'descent') {
      // A returning ship meets the water: a splashdown, or the end of it.
      this.shipDescent.touchdown();
      this.settleOnSurface();
    } else if (s.liftoff && groundImpact && !this.isFailed()) {
      this.event('evt.impact', 'fail', { speed: Math.round(norm(sub(s.v, cross(omega, s.r)))) });
      this.destroy();
    }
    return dt;
  }

  /** Put a vehicle that has come down at rest on the surface, where it came down. */
  private settleOnSurface(): void {
    const s = this.state;
    const up = normalize(s.r);
    const ground = this.groundElevation(s.r);
    // Moved along the radius onto the ground on the WGS-84 ellipsoid (group (b), as switch W did): within 0.19°
    // of its normal, a metre of radius is a metre of height.
    if (s.rigid && this.rigidRuntime?.snapshot) {
      // The lowest point of the body on the surface: the engines' end, upright.
      const snapshot = this.rigidRuntime.snapshot;
      const base = add(s.r, quatRotate(s.rigid.attitudeQ, sub(snapshot.activeBase, snapshot.cg)));
      s.r = addScaled(s.r, up, ground - this.earth.height(s.t, base));
    } else {
      s.r = addScaled(s.r, up, ground - this.earth.height(s.t, s.r));
    }
    s.v = groundVelocityEci(s.r);
    if (s.rigid) {
      s.rigid = { ...s.rigid, omegaBody: quatInverseRotate(s.rigid.attitudeQ, v3(0, 0, OMEGA_EARTH)) };
    }
    this.updateDerived();
  }

  /**
   * A vehicle at rest on the surface — a ship after its splashdown — turning
   * with the Earth while the clock runs on (and the debris still flying).
   */
  private stepLanded(dt: number): void {
    const s = this.state;
    const turn = quatFromAxisAngle(v3(0, 0, 1), OMEGA_EARTH * dt);
    if (this.escape.flight) {
      // the descent module at rest after an abort
      this.escape.rest(turn);
      s.t += dt;
      return;
    }
    s.r = quatRotate(turn, s.r);
    s.v = groundVelocityEci(s.r);
    s.t += dt;
    s.thrust = 0; s.throttle = 0; s.coreThrottle = 0; s.boosterThrottle = 0;
    s.gLoad = 1;
    if (s.rigid && this.rigidRuntime?.snapshot) {
      const attitudeQ = quatNormalize(quatMultiply(turn, s.rigid.attitudeQ));
      s.rigid = this.rigidRuntime.telemetry({ r: s.r, v: s.v, attitudeQ, omegaBody: quatInverseRotate(attitudeQ, v3(0, 0, OMEGA_EARTH)) },
        s.t, this.rigidRuntime.snapshot);
      s.dir = quatRotate(attitudeQ, v3(1, 0, 0));
    }
  }

  private stepOrbit(dt: number): void {
    const s = this.state;
    if (this.rigidRuntime) {
      // a coast that ended here without a burn leaves its turn's limits behind
      this.rigidRuntime.coastRate = Infinity;
      this.rigidRuntime.coastSwing = v3();
    }
    const held = this.rigidRuntime && s.rigid && dt > this.rigidDt + 1e-9 ? this.rigidLink.heldCoastStep(dt) : null;
    if (held) {
      s.r = held.state.r; s.v = held.state.v; s.t += dt; s.rigid = held.telemetry;
      // G02: the navigation coasts along, its IMU still reading.
      this.rigidRuntime?.navigation?.advance(s.t, s.r, s.v, held.state.attitudeQ, held.state.omegaBody);
      s.dir = quatRotate(held.state.attitudeQ, v3(1, 0, 0));
      s.thrust = 0; s.throttle = 0; s.coreThrottle = 0; s.boosterThrottle = 0; s.gLoad = 0;
      s.elements = elementsFromState(s.r, s.v);
      return;
    }
    if (this.rigidRuntime && s.rigid) {
      // G02: prograde as the navigation knows it.
      const nav = this.rigidRuntime.navigation?.aligned ? this.rigidRuntime.navigation.estimate : undefined;
      const prograde = normalize(nav ? nav.v : s.v), attitude = nav ? nav.attitudeQ : s.rigid.attitudeQ;
      this.faultStage();
      // the air held over the step from its start (K2's Va1)
      this.rigidRuntime.heldDensity = this.airEachStage ? NaN : heldDensity(this.earth, s.t, s.r);
      const result = this.rigidRuntime.step(s.t, { r: s.r, v: s.v, attitudeQ: s.rigid.attitudeQ, omegaBody: s.rigid.omegaBody },
        dt, prograde, quatRotate(nosePointingTarget(attitude, prograde), v3(0, 0, 1)), (_elapsed, consumed) => buildRigidVehicle(this.vehicle, {
          payloadDiameter: this.satellite.size ? Math.max(this.satellite.size.width, this.satellite.size.depth) : undefined, payloadLength: this.satellite.size?.height, rcsConsumedKgByStage: consumed }));
      this.rigidRuntime.heldDensity = NaN;
      s.r = result.state.r; s.v = result.state.v; s.t += dt; s.rigid = result.telemetry;
      s.dir = quatRotate(result.state.attitudeQ, v3(1, 0, 0)); s.mass = result.snapshot.mass;
      s.thrust = 0; s.throttle = 0; s.coreThrottle = 0; s.boosterThrottle = 0;
      s.gLoad = norm(result.nonGrav) / G0;
      s.elements = elementsFromState(s.r, s.v);
      this.faultOutcome();
      const height = this.earth.height(s.t, s.r);
      if (height < 80e3) {
        this.event('evt.reentry', 'fail', { alt: Math.round(height / 1000) });
        s.status = 'failed'; s.note = 'reentry';
      }
      return;
    }
    const area = this.orbitArea();
    const mass = Math.max(1, this.vehicle.totalMass());
    s.mass = mass;
    // A separated spacecraft is a blunt body in free molecular flow, not a
    // slender launcher (audit items B15/B33).
    const cd = s.payloadSeparated ? 2.2 : undefined;
    // the air held over the step from its start (K2's Va1)
    const air = this.airEachStage ? NaN : heldDensity(this.earth, s.t, s.r);
    const next = rk4Step(s.t, { r: s.r, v: s.v }, dt, pointMassAcceleration(this.earth, 0, s.dir, mass, 0, s.t, area, cd, undefined, air));
    s.r = next.r;
    s.v = next.v;
    s.t += dt;
    s.thrust = 0;
    s.throttle = 0;
    // Not zero: drag is still applied below 1000 km, and the g-load readout is
    // the non-gravitational acceleration, which is exactly that drag.
    {
      // the air the step flew (group (d): `earth.density`), the table's speed of sound
      const atm = atmosphere(Math.max(0, this.earth.height(s.t, s.r)));
      const vAirO = sub(s.v, cross(v3(0, 0, OMEGA_EARTH), s.r));
      const vAirO2 = dot(vAirO, vAirO);
      const cdO = cd === undefined ? dragCoefficient(Math.sqrt(vAirO2) / atm.a) : tumblingDragCoefficient(cd, Math.sqrt(vAirO2) / atm.a);
      s.gLoad = (0.5 * this.earth.density(s.t, s.r) * vAirO2 * cdO * area) / mass / G0;
    }
    s.elements = elementsFromState(s.r, s.v);
    const up = normalize(s.r);
    s.dir = norm(s.v) > 1 ? normalize(s.v) : up;
    const alt = this.earth.height(s.t, s.r);
    if (alt < 80e3) {
      this.event('evt.reentry', 'fail', { alt: Math.round(alt / 1000) });
      s.status = 'failed';
      s.note = 'reentry';
    }
  }

  private orbitArea(): number {
    // ballistic area of the orbiting object (payload after separation, else the stack)
    if (this.state.payloadSeparated) return Math.max(1, this.vehicle.totalMass() * 0.01);
    return this.vehicle.frontalArea();
  }

  /**
   * Whether this launch was made into a window that could reach the target
   * plane. Steering/early-cutoff checks use this to avoid wasting fuel on a
   * plane the current burn plan cannot correct. Final mission acceptance
   * always checks every requested constraint, including an off-window RAAN.
   */
  /** @internal */
  raanWasReachable(): boolean {
    const want = this.plan.target.raan;
    if (want === null) return false;
    return Math.abs(wrapPi(this.plan.raanExpected - want)) <= RAAN_TOLERANCE;
  }

  /**
   * With bending modelled, the stack breaks up where its shells are loaded past
   * their allowable stress (src/physics/rigid/flex.ts, shell loads).
   */
  private checkShellLoads(): boolean {
    const s = this.state, bending = s.rigid?.flex?.bending;
    if (!bending || !(bending.loadRatio > 1) || !s.liftoff || this.isFailed()) return false;
    const base = this.rigidRuntime?.snapshot?.activeBase.x ?? 0;
    this.event('evt.bendingFailure', 'fail', { x: Math.round(bending.loadStationX - base), pct: Math.round(bending.loadRatio * 100) });
    this.destroy();
    return true;
  }

  /**
   * A six-DOF launcher that has lost control on the ascent breaks up under the air's lateral load,
   * q·α past the vehicle's limit (`breakupLimit`; G08; every six-DOF ascent since G05's Q0). A re-entry is
   * flown at a large angle of attack on purpose and is not judged by it.
   */
  private checkAeroBreakup(q: number): boolean {
    const s = this.state, rigid = s.rigid;
    if (!rigid || s.status !== 'ascent' || !s.liftoff || s.payloadSeparated || this.isFailed()) return false;
    const alphaDeg = Math.hypot(rigid.angleOfAttack, rigid.sideslip) * RAD, qAlpha = q / 1000 * alphaDeg;
    if (!(qAlpha > breakupLimit(this.vehicleSpec.id))) return false;
    this.event('evt.aeroBreakup', 'fail', { qAlpha: Math.round(qAlpha), alphaDeg: +alphaDeg.toFixed(1), q: +(q / 1000).toFixed(1) });
    this.destroy();
    return true;
  }

  /** @internal */
  failSuborbital(): void {
    const s = this.state;
    s.status = 'failed';
    s.note = 'suborbital';
  }

  /**
   * Lose the vehicle. With a crew on it and its escape system armed, the
   * escape fires instead, and it is the rocket alone that is lost.
   */
  destroy(): void {
    const s = this.state;
    if (this.escape.available) {
      const cause = [...this.events].reverse().find((e) => e.severity === 'fail')?.key ?? 'evt.vehicleLost';
      if (this.escape.begin(cause, true)) return;
    }
    s.destroyed = true;
    s.status = 'failed';
    s.note = 'destroyed';
    s.thrust = 0;
    s.throttle = 0;
    this.event('evt.vehicleLost', 'fail', { t: Math.round(s.t) });
  }

  /**
   * G07: the TORU hand controllers in the Engineer mode (null hands the
   * approach back to the automatic system).
   */
  commandToru(cmd: ToruCommand | null): boolean {
    const t = this.state.t;
    const taken = this.state.status === 'rendezvous' && this.rendezvous.command(cmd);
    if (taken) this.actions.push({ t, kind: 'commandToru', cmd: cmd ? { translate: { ...cmd.translate }, rotate: { ...cmd.rotate } } : null });
    return taken;
  }

  /**
   * Abort the launch by hand (the Engineer mode's ABORT): the escape system
   * fires and the rocket, its engines shut down, is left to fall. False when
   * there is no escape to fly. Kept in the command journal (T02).
   */
  commandAbort(): boolean {
    if (!this.escape.available) return false;
    this.actions.push({ t: this.state.t, kind: 'commandAbort' });
    return this.abortLaunch();
  }

  /**
   * @internal The abort itself, by hand or as the mission's `launchAbort`
   * failure (src/physics/sim/failures.ts). The failure is not journaled: the
   * mission document already carries it, and a re-fly strikes it again.
   */
  abortLaunch(): boolean {
    if (!this.escape.available) return false;
    this.event('evt.abortCommand', 'warn');
    return this.escape.begin('evt.abortCommand', false);
  }

  // ------------------------------------------------------------ derived
  /** @internal */
  updateDerived(): void {
    const s = this.state;
    // Group (b): the height above WGS-84, which the air and the ground are on, and the geodetic latitude and longitude
    // (the ground track's), of the position turned to the Earth-fixed frame by the flight's own turn (as `earth.height`
    // turns it; `geodeticOfEci`)
    const geo = geodeticOfEci(this.earth, s.t, s.r);
    s.altitude = geo.h;
    s.altitudeAGL = s.altitude - this.groundElevation(s.r);
    const omega = v3(0, 0, OMEGA_EARTH);
    // C01: an escape or a return in flight reports the air it flies in (`LaunchEscape.windAt`): on Vostok-1's return
    // the wind measured at Saratov (docs/PHYSICS.md §13.6), elsewhere the same scenario wind or still air as below.
    // At rest on the ground (the sphere waiting for its pilot) the vehicle's own again, so no surface wind reads as air.
    const flight = this.escape.flight;
    const vAir = flight && !flight.landed ? flight.airVelocity(flight.state, s.t)
      : this.rigidRuntime ? this.rigidRuntime.airVelocity(s, s.t) : sub(s.v, cross(omega, s.r));
    if (this.rigidRuntime?.snapshot && !this.escape.flight) s.mass = this.rigidRuntime.snapshot.mass;
    s.airspeed = norm(vAir);
    s.speed = norm(s.v);
    // the state's dynamic pressure in the flight's air (group (d): `earth.density`), its Mach number on the table's speed of sound
    const atm = atmosphere(Math.max(0, s.altitude));
    s.q = 0.5 * this.earth.density(s.t, s.r) * s.airspeed * s.airspeed;
    s.mach = s.airspeed / atm.a;
    s.lat = geo.lat * RAD;
    s.lon = geo.lon * RAD;
    const lat0 = this.site.latitude * DEG, lon0 = this.site.longitude * DEG;
    const cosC = Math.sin(lat0) * Math.sin(geo.lat) + Math.cos(lat0) * Math.cos(geo.lat) * Math.cos(geo.lon - lon0);
    s.downrange = R_EARTH * Math.acos(Math.max(-1, Math.min(1, cosC)));
    s.vz = dot(s.v, normalize(s.r));
    if (s.status === 'prelaunch' || s.status === 'orbit' || s.status === 'abort' || s.status === 'rendezvous') s.elements = elementsFromState(s.r, s.v);
  }

  private sample(): void {
    const s = this.state;
    // Fine during powered flight; in orbit, no finer than 1/360 of a period, so
    // that a day of geostationary coasting is a few hundred samples rather than
    // a hundred thousand. (A GEO period is 24 h: at the flat 10 s interval a
    // single day of warped coast wrote 8 640 samples, and the charts, the CSV
    // export and the map's ground track all walk that buffer.)
    const period = isFinite(s.elements.period) && s.elements.period > 0 ? s.elements.period : 5400;
    const interval = s.status === 'ascent' || s.status === 'burn' ? 0.5
      : s.status === 'prelaunch' ? 1
      : Math.max(10, period / 360);
    if (s.t - this.lastSampleT < interval - 1e-6) return;
    this.lastSampleT = s.t;
    // Bounded buffer: past the cap, thin the older half 2:1 and keep the recent
    // flight at full resolution. The buffer is mutated in place, never
    // reassigned — the telemetry panel, the CSV export and the replay view all
    // hold a reference to this very array.
    if (this.telemetry.length >= TELEMETRY_CAP) {
      const half = this.telemetry.length >> 1;
      const kept: TelemetrySample[] = [];
      for (let i = 0; i < half; i += 2) kept.push(this.telemetry[i]);
      this.telemetry.splice(0, half, ...kept);
      this.telemetryGeneration++;
    }
    const act = this.vehicle.active;
    // G04: the sample carries the loop's latest linearisation (shared, immutable) while it is recent.
    const rigid = cloneRigidTelemetry(s.rigid), linear = this.rigidRuntime?.latestLinear;
    if (rigid && linear && s.t - linear.t <= 1.5) rigid.linearModel = linear;
    // G02: what the navigation believes, against the truth and the filter's σ.
    const navigation = this.rigidRuntime?.navigation?.record();
    if (rigid && navigation) rigid.navigation = navigation;
    // E04: while an attitude test runs, the samples carry a stub; the one where it ends, the whole
    // record (once — a physics worker sends every sample across).
    const test = this.rigidRuntime?.attitudeTest;
    if (rigid && test && s.t >= test.startS) {
      if (!test.done) rigid.attitudeTest = attitudeTestStub(test);
      else if (this.reportedAttitudeTest !== test) { rigid.attitudeTest = test; this.reportedAttitudeTest = test; }
    }
    this.telemetry.push({
      rigid,
      t: s.t, alt: s.altitude, vInertial: s.speed, vAir: s.airspeed, q: s.q, mach: s.mach, gLoad: s.gLoad,
      mass: s.mass, thrust: s.thrust, throttle: s.throttle, pitch: s.pitchCmd,
      ap: isFinite(s.elements.apoapsisAlt) ? s.elements.apoapsisAlt : -1, pe: s.elements.periapsisAlt, inc: s.elements.i * RAD,
      // After separation the launcher is not the thing being flown any more:
      // report what the spacecraft has, exactly as `captureFrame` does for the
      // HUD. The telemetry chart and the CSV export used to keep reporting the
      // spent upper stage's Δv, which is not the number that matters and not
      // the number on screen.
      dvRemaining: s.payloadSeparated ? this.vehicle.spacecraftDeltaV() : this.vehicle.deltaVRemaining(),
      downrange: s.downrange, lat: s.lat, lon: s.lon,
      stage: act ? act.index + 1 : 0, phase: s.status === 'ascent' ? s.ascentPhase ?? '' : s.status,
      // G01: the explicit guidance, during the ascent.
      ...(this.explicitGuidance?.record && s.status === 'ascent' ? { explicitGuidance: { ...this.explicitGuidance.record } } : {}),
    });
  }

  /** Current Julian date of the simulation clock. */
  julianDate(): number {
    return julianDate(this.cfg.launchTime) + this.state.t / 86400;
  }
  /** Greenwich sidereal angle now: the flight's one Earth angle (`earth.angle`) at the clock. */
  siderealAngle(): number {
    return this.earth.angle(this.state.t);
  }
}