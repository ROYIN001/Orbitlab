/**
 * VisualFrame: an immutable snapshot of everything the renderer and the HUD
 * need to draw one instant of a flight.
 *
 * The target state is that the 3D views, the map, the onboard overlay and the
 * telemetry panel are all driven from frames rather than from the live
 * Simulation object, so that a recorded flight can be scrubbed, replayed and
 * rendered exactly like the live run. `captureFrame` is the single place where
 * the live state is turned into a frame; the flight recorder stores frames and
 * interpolates between them when the user seeks.
 *
 * Status after wave 1: the 3D renderer half is closed — `SceneManager`,
 * `RocketView`, `DebrisView`, `LaunchPadView`, the camera rig and the orbit
 * lines read nothing but a frame. The map (`ui/map.ts`), the onboard overlay
 * (`ui/onboard.ts`), the HUD (`ui/hud.ts`) and the telemetry panel
 * (`ui/telemetry.ts`) still take a `Simulation` and must be converted before
 * the recorder can scrub them. See the wave-1 hand-off notes.
 *
 * Status after wave 2: `src/replay/recorder.ts` stores frames as the live
 * flight runs and `interpolateFrames` (below) produces the frame for any
 * mission time between two of them, which is how seeking works — replay never
 * re-simulates. The HUD is frame-driven now. The map and the onboard overlay
 * still take a `Simulation`, so they are handed a frame-backed view of the
 * mission (`src/replay/simview.ts`) until they are converted properly; the
 * telemetry panel stays live on purpose, since it charts the whole flight.
 */
import type { Simulation, SimStatus, DescentPhase, Debris, DebrisVisual, Losses } from './simulation';
import type { AbortState, CrewState } from './sim/types';
import type { RendezvousState } from './sim/rendezvous';
import type { ApolloState } from './sim/apollo';
import type { AscentPhase } from './guidance';
import type { VehicleSpec } from '../types';
import type { Vec3 } from './vec3';
import type { ReturnTarget } from './sim/return-guidance';
import { clone, lerp, v3 } from './vec3';
import { flightEarth, TABLE_DATA } from './flight-earth';
import { propagateCoast } from './rigid/orbit-prediction';
import { atmosphere } from './atmosphere';
import { OMEGA_EARTH } from './constants';
import { geodeticFromEcef } from '../astro/base/geodesy';
import { cloneRigidTelemetry, interpolateRigidTelemetry, sameRigidConfiguration, type RigidTelemetry } from './rigid/telemetry';
import { quatFromAxisAngle, quatRotate } from './rigid/math';
import { cloneEom, type EomRecord } from './eom';

export interface StageFrame {
  id: string;
  index: number;
  attached: boolean;
  /** engines producing thrust at this instant */
  burning: boolean;
  /** remaining propellant as a fraction of the stage's full load, 0..1 */
  propellantFraction: number;
  isSpacecraft: boolean;
  /** true once the stage's engines have been commanded to light for the first time */
  ignited?: boolean;
  /**
   * Mission time at which this stage's engines were first ignited. Only
   * meaningful when `ignited` is true: a liquid first stage lights a few
   * seconds *before* T-0, so this is legitimately negative on the pad and a
   * numeric "never happened" sentinel would be ambiguous — test `ignited`.
   */
  ignitionTime?: number;
  /** mission time at which this stage separated (-1 while attached) */
  sepTime?: number;
  /** fraction of this stage's engines still running, 0..1 */
  engineFraction?: number;
  /**
   * Throttle the *core engines of this stage* are actually running at, 0..1.
   *
   * `VisualFrame.throttle` is the guidance command. `VehicleModel.thrust`
   * clamps it to the engine's minimum throttle and, while strap-ons are
   * burning, to `throttleWithBoosters` — Angara's core drops to 30 % twenty
   * seconds after liftoff while the command stays at 1. The plume must follow
   * the clamped value, otherwise a throttled-down core draws a full plume.
   */
  effectiveThrottle?: number;
}

export interface BoosterFrame {
  /** booster group id */
  id: string;
  stageId: string;
  attached: boolean;
  burning: boolean;
  propellantFraction: number;
  /** mission time at which the booster burned out or was jettisoned (-1 while burning) */
  burnoutTime?: number;
  /** throttle this group's engines are actually running at (see `StageFrame.effectiveThrottle`) */
  effectiveThrottle?: number;
}

export interface DebrisFrame {
  rigid?: RigidTelemetry;
  id: number;
  name: string;
  r: Vec3;
  v: Vec3;
  dir: Vec3;
  alive: boolean;
  /** recovery engines firing (entry or landing burn) */
  burning: boolean;
  visual: DebrisVisual;
  outcome?: Debris['outcome'];
  createdAt: number;
  /** ambient pressure at *this* object's altitude, Pa (0 above the atmosphere) */
  pressure?: number;
  /**
   * Offset along `+dir`, in metres, from `r` to the BASE of the drawn body.
   *
   * The simulation gives every jettisoned object the position of the vehicle it
   * came off (`r = s.r`), and the renderer draws the base of the lowest still
   * attached stage at that same point — so a spent stage drawn base-first would
   * occupy exactly the volume the remaining stack has just moved into, and the
   * two interpenetrate for the whole separation. The offset restores the
   * stacking geometry: a spent stage hangs *below* the separation plane
   * (`anchor = -height`), fairing halves sit at the top of the stack
   * (`anchor = +height of the attached stages`), and strap-ons, whose bases
   * really were level with the core's, keep `anchor = 0`.
   */
  anchor?: number;
  /**
   * First-stage recovery state, for the grid fins, legs and landing burn, and
   * where the stage is being flown to — the landing zone or the drone ship the
   * renderer draws under it.
   */
  recovery?: {
    phase: NonNullable<Debris['recovery']>['phase']; landed: boolean; target?: ReturnTarget; missDistance?: number;
    /** the landing burn has lit (the legs come out for it) */
    landingBurn?: boolean;
  };
  /**
   * Where this object came down, once it has. Carried on the frame so the
   * telemetry panel's spent-stage list can be driven from the displayed
   * instant instead of from the live `Simulation` — scrubbing back to before
   * the impact must not show the impact coordinates. `t`: the mission time it
   * touched the ground or the sea (absent on older recordings).
   */
  impact?: { lat: number; lon: number; t?: number };
  /**
   * Once it is down, the mission time its `r` and `v` are for (`Debris.restT`):
   * its contact (`impact.t`), or the frame's own instant for one the
   * simulation carries round with the Earth (a landed stage, Vostok-1's pieces).
   */
  restT?: number;
  /** C01: a crew member on his own parachutes: how far each canopy is open, and whether he is still in his seat */
  crew?: CrewState;
  /**
   * C01: a body heated by its entry (Vostok-1's instrument module and its
   * pieces): the heat flux at its stagnation point, W/m², its temperature, K,
   * whether it is melting away, and what is left of its mass, 0–1
   */
  entry?: { heatFlux: number; temperature: number; ablating: boolean; massFraction: number };
  /** C01: a piece of the body with this id, which broke up */
  fragmentOf?: number;
}

/**
 * Classical elements of the tracked vehicle. The field set is a superset of
 * `OrbitalElements`, so a frame's elements can be handed straight to
 * `sampleOrbit` and friends without reaching back into the live simulation.
 */
export interface FrameElements {
  a: number;
  e: number;
  i: number;
  raan: number;
  argp: number;
  /** true anomaly, rad */
  nu: number;
  /** specific orbital energy, J/kg */
  energy: number;
  /** specific angular momentum, m^2/s */
  h: number;
  /** argument of latitude (argp + nu), rad */
  u: number;
  periapsisAlt: number;
  apoapsisAlt: number;
  period: number;
}

export interface VisualFrame {
  /** Optional for legacy recordings; new snapshots use schema 2. */
  schemaVersion?: number;
  rigid?: RigidTelemetry;
  /** The equations of motion as the frame's last flight step solved them (roadmap E02). */
  eom?: EomRecord;
  t: number;
  status: SimStatus;
  ascentPhase: AscentPhase | null;
  /** a suborbital flight's return (`SimState.descentPhase`); absent on older recordings */
  descentPhase?: DescentPhase | null;
  /** a launch abort (`SimState.abort`, roadmap G06): the escaping body is what the frame's state describes */
  abort?: AbortState;
  /** a rendezvous with the station (`SimState.rendezvous`, roadmap G07): the station and the approach */
  rendezvous?: RendezvousState;
  /** HUD note key (countdown, ascent, coast, burn, orbit, orbitOffTarget, suborbital, destroyed, reentry, noLiftoff) */
  note: string;
  r: Vec3;
  v: Vec3;
  /** unit body axis (ECI) */
  dir: Vec3;
  throttle: number;
  thrust: number;
  mass: number;
  altitude: number;
  altitudeAGL: number;
  airspeed: number;
  speed: number;
  vz: number;
  q: number;
  mach: number;
  gLoad: number;
  /** ambient pressure, Pa (0 in space) */
  pressure: number;
  /** Greenwich sidereal angle, rad */
  theta: number;
  /** Julian date at this instant — drives the sun direction, sky and shading */
  jd: number;
  lat: number;
  lon: number;
  downrange: number;
  pitchCmd: number;
  elements: FrameElements;
  stages: StageFrame[];
  boosters: BoosterFrame[];
  activeStageIndex: number;
  fairingAttached: boolean;
  payloadSeparated: boolean;
  /** C01: Apollo's flight from the parking orbit */
  apollo?: ApolloState;
  /** C01: parts dropped on the way up (`StageSpec.jettisons`) — the Saturn V's interstage ring and escape tower */
  jettisoned?: { interstage: boolean; tower: boolean; aftSkirt?: boolean };
  destroyed: boolean;
  liftoff: boolean;
  debris: DebrisFrame[];
  /** number of events emitted up to and including this instant */
  eventCount: number;
  nextBurnTime: number;
  dvRemaining: number;
  maxQ: { value: number; t: number; alt: number };
  /**
   * Cumulative ascent Δv book-keeping (ideal, gravity, drag and steering
   * losses), m/s. Four monotonic numbers, carried on the frame so the
   * telemetry panel can be driven from a seeked frame instead of from the live
   * `SimState` — audit item B3 names this as the prerequisite for converting
   * `ui/telemetry.ts`.
   */
  losses: Losses;
  /** mission time of liftoff (<0 before it happens) */
  liftoffT?: number;
  /** mission time of payload separation (<0 before it happens) */
  payloadSepT?: number;
  /**
   * Bounding size of the deployed payload, m. Static for a given mission, but
   * carried on the frame so camera framing after payload separation needs no
   * reference to the live Simulation (or to the mission config) — a replayed
   * frame frames the spacecraft exactly like the live run did.
   */
  payloadHeight?: number;
  payloadWidth?: number;
  /**
   * Vehicle name ("Falcon 9 Block 5"). A proper noun, not a translated string:
   * it labels the space-view marker, which draws it into a canvas texture.
   */
  vehicleName?: string;
}

// ------------------------------------------------------------- stack layout

/**
 * Stacking geometry of a launch vehicle, in metres above the bottom of the
 * full stack.
 *
 * Both `RocketView` (which lays the attached parts out) and `captureFrame`
 * (which anchors the jettisoned ones, see `DebrisFrame.anchor`) need the same
 * numbers; computing them twice is how the fairing ended up 15 m inside the
 * second stage. This is pure spec arithmetic — no Three.js, no DOM — so it
 * lives next to the frame it feeds.
 */
export interface StackLayout {
  /** stacking height of each entry of `spec.stages` (0 for a spacecraft), m */
  height: number[];
  /** height of each entry's base above the bottom of the stack, m */
  base: number[];
  /**
   * Diameter of whatever sits directly on top of each entry — the next
   * non-spacecraft stage, else the fairing, else nothing. It is what decides
   * the interstage adapter, and `RocketView` used to re-derive the same rule
   * for the cone it draws, so the two could drift.
   */
  topDiameter: (number | null)[];
  /** total height of the launcher stack — the base of the fairing/payload, m */
  total: number;
}

/**
 * Height of the interstage adapter drawn between two body diameters, m.
 * Diameters within 50 mm get a flush band instead, which adds no height.
 */
export function interstageHeight(lowerDiameter: number, upperDiameter: number | null): number {
  if (upperDiameter === null) return 0;
  const d = Math.abs(upperDiameter - lowerDiameter);
  return d > 0.05 ? d * 1.1 + 0.6 : 0;
}

const layoutCache = new WeakMap<VehicleSpec, StackLayout>();

/** Stacking heights of a vehicle's stages (cached per spec). */
export function stackLayout(spec: VehicleSpec): StackLayout {
  const hit = layoutCache.get(spec);
  if (hit) return hit;
  const height: number[] = [];
  const base: number[] = [];
  const topDiameter: (number | null)[] = [];
  let total = 0;
  for (let i = 0; i < spec.stages.length; i++) {
    const st = spec.stages[i];
    base.push(total);
    if (st.isSpacecraft) { height.push(0); topDiameter.push(null); continue; }
    const next = spec.stages.slice(i + 1).find((s) => !s.isSpacecraft);
    // a fairing with its own adapter cone stands flush on the stage below it
    const ownAdapter = !next && !!spec.fairing?.adapter;
    const topD = next ? next.diameter : spec.fairing ? (ownAdapter ? st.diameter : spec.fairing.diameter) : null;
    topDiameter.push(topD);
    const h = st.length + interstageHeight(st.diameter, topD);
    height.push(h);
    total += h;
  }
  const out: StackLayout = { height, base, topDiameter, total };
  layoutCache.set(spec, out);
  return out;
}

/**
 * Where the *still attached* part of the stack started at mission time `at`, m
 * above the bottom of the full stack. The renderer draws that point at `s.r`,
 * so it is also the conversion between stack coordinates and the floating
 * origin.
 *
 * Evaluated at an arbitrary instant rather than "now" because that is what
 * makes `debrisAnchor` a pure function of state. It reads only `attached` and
 * `sepTime`, both of which the simulation writes once and never rewrites.
 */
function attachedBaseAt(sim: Simulation, layout: StackLayout, at: number): number {
  let base = 0;
  const stages = sim.vehicle.stages;
  for (let i = 0; i < stages.length; i++) {
    const st = stages[i];
    if (st.spec.isSpacecraft) continue;
    // still attached now, or still attached *then*
    if (st.attached || st.sepTime > at) break;
    base += layout.height[i] ?? 0;
  }
  return base;
}

/**
 * A recovered stage is flown, and lands, on its physics point: that is where
 * its legs touch the ground. It separates hanging below the stack like any
 * spent stage, and eases up onto that point over the seconds after, while it
 * is still close enough to the stack for the offset to matter.
 */
const RECOVERY_ANCHOR_SETTLE = [2, 20] as const;

/**
 * Offset from `d.r` to the base of the drawn body — see `DebrisFrame.anchor`.
 *
 * Deliberately **not** memoised. It used to be cached in a per-Simulation
 * WeakMap, filled on the first `captureFrame` that saw the object, and the
 * fairing branch read the LIVE attached state to fill it. That made
 * `captureFrame(sim)` a function of how often it had been called rather than of
 * the state alone, against this file's own contract — and `App.frame`
 * fast-forwards with `recorder.advance(min(600, …), 3000)`, so one advance can
 * swallow a fairing jettison and a later stage separation and latch the wrong
 * anchor. Asking for the stack as it stood at `d.createdAt` gives the same
 * answer from any call order, and the scan is four comparisons over a list that
 * is never longer than four stages.
 */
function debrisAnchor(sim: Simulation, d: Debris, layout: StackLayout): number {
  if (d.visual.kind === 'stage' || d.visual.kind === 'upperStage') {
    // the spent stage hangs below the separation plane, which is where the
    // remaining stack's base — and therefore the origin — now sits
    const idx = sim.vehicle.stages.findIndex((st) => st.spec.name === d.name);
    const hang = -(idx >= 0 ? layout.height[idx] : d.visual.length);
    if (!d.recovery) return hang;
    const age = sim.state.t - d.createdAt;
    const [from, to] = RECOVERY_ANCHOR_SETTLE;
    const k = Math.max(0, Math.min(1, (age - from) / (to - from)));
    return hang * (1 - k * k * (3 - 2 * k));
  }
  if (d.visual.kind === 'fairing') {
    // the halves come off the top of whatever was still attached at jettison;
    // a later stage separation must not move a fairing that is already gone
    return layout.total - attachedBaseAt(sim, layout, d.createdAt);
  }
  return 0;
}

/** Ambient pressure at a debris item's own altitude (a landing booster at 2 km
 *  must not draw the vacuum-expanded plume of a second stage at 200 km): its height above WGS-84 at the flight's
 *  time (group (b)). */
function debrisPressure(sim: Simulation, r: Vec3): number {
  const alt = sim.earth.height(sim.state.t, r);
  return alt > 1000e3 ? 0 : atmosphere(Math.max(0, alt)).p;
}

/**
 * Cached one-shot event times, keyed by simulation. `sim.events` only ever
 * grows, so the scan is redone only when its length changes instead of twice
 * per rendered frame over an array that reaches 30+ entries on a full mission.
 */
interface EventTimes { count: number; liftoffT: number; payloadSepT: number }
const eventTimes = new WeakMap<Simulation, EventTimes>();

function oneShotTimes(sim: Simulation): EventTimes {
  let c = eventTimes.get(sim);
  if (!c) { c = { count: -1, liftoffT: -1, payloadSepT: -1 }; eventTimes.set(sim, c); }
  if (c.count !== sim.events.length) {
    c.count = sim.events.length;
    if (c.liftoffT < 0) c.liftoffT = sim.events.find((e) => e.key === 'evt.liftoff')?.t ?? -1;
    if (c.payloadSepT < 0) c.payloadSepT = sim.events.find((e) => e.key === 'evt.payloadSep')?.t ?? -1;
  }
  return c;
}

/** Snapshot the live simulation into a frame. */
export function captureFrame(sim: Simulation): VisualFrame {
  const s = sim.state;
  const el = s.elements;
  const times = oneShotTimes(sim);
  const layout = stackLayout(sim.vehicleSpec);
  const stages: StageFrame[] = [];
  const boosters: BoosterFrame[] = [];
  // a hot stage lit above the active one fires through the truss (`VehicleModel.hotStage`)
  const hot = sim.vehicle.hotStage();
  for (const st of sim.vehicle.stages) {
    const burning = st.ignited && !st.cutoff && !st.burnedOut && st.engineFraction > 0 && st.attached
      && (st.index === sim.vehicle.activeIndex || st === hot) && s.thrust > 0;
    stages.push({
      id: st.spec.id,
      index: st.index,
      attached: st.attached,
      burning,
      propellantFraction: st.spec.propellantMass > 0 ? Math.max(0, Math.min(1, st.propellant / st.spec.propellantMass)) : 0,
      isSpacecraft: !!st.spec.isSpacecraft,
      ignited: st.ignited,
      ignitionTime: st.ignitionTime,
      // -1 means "has not separated": `sepTime` is only ever written by
      // separateStage, so a still-attached stage must not report 0.
      sepTime: st.attached ? -1 : st.sepTime,
      engineFraction: st.engineFraction,
      // `s.coreThrottle` is what `VehicleModel.thrust` actually applied on the
      // last step, solid profile included — only the active stage can be
      // `burning`, so one recorded number covers the whole list, but for a
      // hot stage lit above it, which has its own (`s.hotThrottle`).
      effectiveThrottle: burning ? st === hot ? s.hotThrottle ?? 0 : s.coreThrottle : 0,
    });
    for (const b of st.boosters) {
      const bBurning = b.attached && b.ignited && !b.burnedOut && st.attached;
      boosters.push({
        id: b.spec.id,
        stageId: st.spec.id,
        attached: b.attached,
        burning: bBurning,
        effectiveThrottle: bBurning ? s.boosterThrottle : 0,
        propellantFraction: b.spec.propellantMass > 0 ? Math.max(0, Math.min(1, b.propellant / b.spec.propellantMass)) : 0,
        // burnoutTime is written by burnout and by jettisonBooster only; a
        // booster that is still burning must report -1, not 0.
        burnoutTime: b.burnoutTime > 0 ? b.burnoutTime : -1,
      });
    }
  }
  const debris: DebrisFrame[] = sim.debris.map((d) => ({
    rigid: cloneRigidTelemetry(d.rigid),
    id: d.id,
    pressure: debrisPressure(sim, d.r),
    name: d.name,
    r: clone(d.r),
    v: clone(d.v),
    dir: clone(d.dir),
    alive: d.alive,
    burning: !!d.recovery?.burning,
    visual: d.visual,
    outcome: d.outcome,
    createdAt: d.createdAt,
    anchor: d.rigid ? d.rigid.renderOffsetBody.x : debrisAnchor(sim, d, layout),
    // the target is the simulation's, which never writes into one; a seek hands out a copy (see `cloneFrame`)
    recovery: d.recovery ? { phase: d.recovery.phase, landed: d.recovery.landed, target: d.recovery.target, missDistance: d.recovery.missDistance,
      landingBurn: !!d.recovery.landingStarted } : undefined,
    impact: d.impact && { ...d.impact },
    restT: d.restT,
    ...(d.crew ? { crew: { ...d.crew } } : {}),
    ...(d.entry ? { entry: { heatFlux: d.entry.heatFlux, temperature: d.entry.temperature, ablating: d.entry.ablating,
      massFraction: d.entry.initialMass > 0 ? Math.max(0, Math.min(1, d.mass / d.entry.initialMass)) : 1 } } : {}),
    ...(d.fragmentOf !== undefined ? { fragmentOf: d.fragmentOf } : {}),
  }));
  return {
    t: s.t,
    schemaVersion: 2,
    // G08: the control system's record is the runtime's, which never writes into one; a seek hands out a copy (see `cloneFrame`)
    rigid: cloneRigidTelemetry(s.rigid),
    ...(s.eom ? { eom: cloneEom(s.eom) } : {}),
    status: s.status,
    ascentPhase: s.ascentPhase,
    ...(s.descentPhase ? { descentPhase: s.descentPhase } : {}),
    ...(s.abort ? { abort: cloneAbort(s.abort) } : {}),
    ...(s.rendezvous ? { rendezvous: cloneRendezvous(s.rendezvous) } : {}),
    note: s.note,
    r: clone(s.r),
    v: clone(s.v),
    dir: clone(s.dir),
    throttle: s.throttle,
    thrust: s.thrust,
    mass: s.mass,
    altitude: s.altitude,
    altitudeAGL: s.altitudeAGL,
    airspeed: s.airspeed,
    speed: s.speed,
    vz: s.vz,
    q: s.q,
    mach: s.mach,
    gLoad: s.gLoad,
    pressure: s.altitude > 1000e3 ? 0 : atmosphere(Math.max(0, s.altitude)).p,
    theta: s.theta,
    jd: sim.julianDate(),
    lat: s.lat,
    lon: s.lon,
    downrange: s.downrange,
    pitchCmd: s.pitchCmd,
    elements: {
      a: el.a, e: el.e, i: el.i, raan: el.raan, argp: el.argp, nu: el.nu, energy: el.energy, h: el.h, u: el.u,
      periapsisAlt: el.periapsisAlt, apoapsisAlt: el.apoapsisAlt, period: el.period,
    },
    stages,
    boosters,
    activeStageIndex: sim.vehicle.activeIndex,
    fairingAttached: sim.vehicle.fairingAttached,
    payloadSeparated: s.payloadSeparated,
    ...(sim.vehicle.jettisoned.interstage || sim.vehicle.jettisoned.tower || sim.vehicle.jettisoned.aftSkirt ? { jettisoned: { ...sim.vehicle.jettisoned } } : {}),
    ...(sim.apollo.active ? { apollo: sim.apollo.frame() } : {}),
    destroyed: s.destroyed,
    liftoff: s.liftoff,
    debris,
    eventCount: sim.events.length,
    nextBurnTime: s.nextBurnTime,
    dvRemaining: s.payloadSeparated ? sim.vehicle.spacecraftDeltaV() : sim.vehicle.deltaVRemaining(),
    maxQ: { ...s.maxQ },
    losses: { ...s.losses },
    liftoffT: times.liftoffT,
    payloadSepT: times.payloadSepT,
    payloadHeight: sim.satellite.size?.height,
    payloadWidth: sim.satellite.size?.width,
    vehicleName: sim.vehicleSpec.name,
  };
}

// ---------------------------------------------------------------- replay

/** Linear blend of two scalars; non-finite inputs fall back to the earlier one. */
function mix(a: number, b: number, u: number): number {
  if (!isFinite(a) || !isFinite(b)) return a;
  return a + (b - a) * u;
}

/** Blend two angles (rad) along the shortest arc. */
function mixAngle(a: number, b: number, u: number): number {
  if (!isFinite(a) || !isFinite(b)) return a;
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * u;
}

/** Blend two longitudes (deg) across the ±180° seam. */
function mixLon(a: number, b: number, u: number): number {
  let d = b - a;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  const x = a + d * u;
  return x > 180 ? x - 360 : x < -180 ? x + 360 : x;
}

/** Shortest-arc interpolation of two (unit) direction vectors. */
function slerp(a: Vec3, b: Vec3, u: number): Vec3 {
  const d = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  // Nearly parallel (or exactly antiparallel, where the arc is undefined):
  // a normalised lerp is both stable and visually indistinguishable.
  if (d > 0.9995 || d < -0.9995) {
    const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * u;
    const n = Math.sqrt(x * x + y * y + z * z);
    return n > 1e-9 ? { x: x / n, y: y / n, z: z / n } : clone(a);
  }
  const theta = Math.acos(d);
  const s = Math.sin(theta);
  const k0 = Math.sin((1 - u) * theta) / s;
  const k1 = Math.sin(u * theta) / s;
  return { x: a.x * k0 + b.x * k1, y: a.y * k0 + b.y * k1, z: a.z * k0 + b.z * k1 };
}

/**
 * A point on the turning ground between `a` and `b`, `u` of the way: turned
 * about the Earth's axis (+z) through `u` of the angle between them, its
 * height along z blended (exact for a point carried round with the Earth).
 */
function turnWithEarth(a: Vec3, b: Vec3, u: number): Vec3 {
  const da = Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x);
  const d = da > Math.PI ? da - 2 * Math.PI : da < -Math.PI ? da + 2 * Math.PI : da;
  const ra = Math.hypot(a.x, a.y), rb = Math.hypot(b.x, b.y), lon = Math.atan2(a.y, a.x) + d * u, rr = ra + (rb - ra) * u;
  return { x: rr * Math.cos(lon), y: rr * Math.sin(lon), z: a.z + (b.z - a.z) * u };
}

/** A deep copy of a rendezvous's state. */
export function cloneRendezvous(a: RendezvousState): RendezvousState {
  return {
    ...a, station: { r: clone(a.station.r), v: clone(a.station.v), q: { ...a.station.q } },
    rel: { r: clone(a.rel.r), v: clone(a.rel.v) }, burns: a.burns.map((b) => ({ ...b })),
    ...(a.contact ? { contact: { ...a.contact } } : {}),
  };
}

/** Cubic Hermite between two states `span` seconds apart: an orbit's arc, not its chord. */
function hermite(ar: Vec3, av: Vec3, br: Vec3, bv: Vec3, u: number, span: number): { r: Vec3; v: Vec3 } {
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = (u3 - 2 * u2 + u) * span, h01 = -2 * u3 + 3 * u2, h11 = (u3 - u2) * span;
  const d00 = (6 * u2 - 6 * u) / span, d10 = 3 * u2 - 4 * u + 1, d01 = (-6 * u2 + 6 * u) / span, d11 = 3 * u2 - 2 * u;
  const m = (c0: number, c1: number, c2: number, c3: number): Vec3 => ({
    x: c0 * ar.x + c1 * av.x + c2 * br.x + c3 * bv.x, y: c0 * ar.y + c1 * av.y + c2 * br.y + c3 * bv.y, z: c0 * ar.z + c1 * av.z + c2 * br.z + c3 * bv.z });
  return { r: m(h00, h10, h01, h11), v: m(d00, d10, d01, d11) };
}

/**
 * The rendezvous between two frames, the flags of the nearer frame. The station goes the spacecraft's own way
 * (`path` in `interpolateFrames`), so the two keep their places: the cubic in a rendezvous and, docked, on a span
 * under a quarter of the orbit; the line on a longer one, where the spacecraft keeps it. On the cubic there the
 * station was drawn 14,945 km from the spacecraft docked to it (a 7,981 s span). The spacecraft's place from the
 * station, in the station's turning axes, is constant while docked and takes the cubic at any span.
 */
function blendRendezvous(a: RendezvousState | undefined, b: RendezvousState | undefined, u: number, span: number,
  path: (ar: Vec3, av: Vec3, br: Vec3, bv: Vec3) => { r: Vec3; v: Vec3 }): RendezvousState {
  if (!a || !b) return cloneRendezvous((u < 0.5 ? a : b) ?? (a ?? b)!);
  const near = cloneRendezvous(u < 0.5 ? a : b);
  const st = path(a.station.r, a.station.v, b.station.r, b.station.v);
  const rel = hermite(a.rel.r, a.rel.v, b.rel.r, b.rel.v, u, span);
  const qa = a.station.q, qb = b.station.q;
  const dotq = qa.w * qb.w + qa.x * qb.x + qa.y * qb.y + qa.z * qb.z < 0 ? -1 : 1;
  const q = { w: mix(qa.w, dotq * qb.w, u), x: mix(qa.x, dotq * qb.x, u), y: mix(qa.y, dotq * qb.y, u), z: mix(qa.z, dotq * qb.z, u) };
  const qn = Math.hypot(q.w, q.x, q.y, q.z) || 1;
  return { ...near, station: { r: st.r, v: st.v, q: { w: q.w / qn, x: q.x / qn, y: q.y / qn, z: q.z / qn } }, rel,
    range: mix(a.range, b.range, u), rangeRate: mix(a.rangeRate, b.rangeRate, u),
    ...(a.axial !== undefined && b.axial !== undefined ? { axial: mix(a.axial, b.axial, u), lateral: mix(a.lateral ?? 0, b.lateral ?? 0, u) } : {}),
    propellant: mix(a.propellant, b.propellant, u) };
}

/** A deep copy of an abort's state. */
export function cloneAbort(a: AbortState): AbortState {
  return { ...a, motors: { ...a.motors }, ...(a.rocketLost ? { rocketLost: { r: clone(a.rocketLost.r), t: a.rocketLost.t } } : {}),
    ...(a.tether ? { tether: { sphere: clone(a.tether.sphere), module: clone(a.tether.module) } } : {}) };
}

/**
 * A deep copy of plain data: objects and arrays of numbers, strings and
 * booleans, such as Apollo's state and a recovery. A seek pays for it on every
 * call, and the launch audio seeks tens of times an animation frame
 * (audio/launch-audio.ts), so it is a spread and a walk over the values:
 * 0.16 µs for a recovery and 0.5–2 µs for Apollo's state, where
 * `structuredClone` took 2.9 and 3.5–12 µs (Node 22).
 */
function copyPlain<T extends object>(o: T): T {
  if (Array.isArray(o)) return o.map((x) => (x && typeof x === 'object' ? copyPlain(x) : x)) as T;
  const out = { ...o } as Record<string, unknown>;
  for (const k in out) { const v = out[k]; if (v && typeof v === 'object') out[k] = copyPlain(v); }
  return out as T;
}

/**
 * G08: the vehicle's telemetry in a copy of a frame (a seek's, or what the
 * recorder hands out), made its own down to the control system's failures
 * and the FDIR's state (`controlFaults`), which
 * `cloneRigidTelemetry` and `interpolateRigidTelemetry` share. A copy there
 * would land in the seven chunks that carry rigid/telemetry.ts, against the
 * precache budget (budgets.json); here it is in the two that carry this file,
 * and only a flight with failures set pays for it. `r` is a fresh copy. Debris
 * telemetry goes through it too, though only the flown vehicle carries a
 * record (simulation.ts).
 */
function ownFaults(r: RigidTelemetry | undefined): RigidTelemetry | undefined {
  if (r?.controlFaults) r.controlFaults = copyPlain(r.controlFaults);
  return r;
}

/** A deep copy of a debris frame's own sub-objects (its `visual` is shared, immutable data). */
function cloneDebrisFrame(d: DebrisFrame): DebrisFrame {
  return {
    ...d,
    rigid: ownFaults(cloneRigidTelemetry(d.rigid)),
    r: clone(d.r),
    v: clone(d.v),
    dir: clone(d.dir),
    // with the place it is flown to, which the stored frames share with the simulation (see `cloneFrame`)
    recovery: d.recovery && copyPlain(d.recovery),
    impact: d.impact ? { ...d.impact } : undefined,
    ...(d.crew ? { crew: { ...d.crew } } : {}),
    ...(d.entry ? { entry: { ...d.entry } } : {}),
  };
}

/**
 * Deep copy of a frame, down to every sub-object a consumer could write to.
 *
 * The recording is append-only and must stay that way, but nothing in the type
 * system enforces it: a frame handed out by a seek travels through
 * `replay/simview.ts` into `ui/map.ts` and `ui/onboard.ts`, files this wave
 * does not own. Every path that returns "the frame at time t" therefore returns
 * a copy, so a caller that mutates what it was given cannot corrupt the
 * recording. That includes what changes seldom: the parts dropped on the way
 * up (`jettisoned`), which flip once each; Apollo's state (`apollo`), whose
 * Moon figures, next milestone and the bodies beside it change every frame and
 * whose plan (`sequence`, `tli`, `perilune`, `mcc`) changes at its burns;
 * where a recovered stage is flown to (`debris[].recovery.target`); and, in a
 * six-DOF flight with control-system failures (G08), the failures and the
 * FDIR's state (`rigid.controlFaults`), whose rates and sensor errors change
 * every step and whose lists change at each failure and FDIR decision. Apollo's
 * state and a recovery are plain data, copied whole (`copyPlain`) rather than
 * field by field: a hand-written copy of Apollo's state would cost hundreds of
 * bytes in each of the two chunks that carry this file, against the precache
 * budget (budgets.json).
 *
 * Shared *immutable* data is deliberately aliased: `debris[].visual` is a spec
 * object owned by the simulation, and copying it per frame would cost more than
 * the rest of the frame put together. A recovery's target is shared one step
 * earlier, between the simulation and the frames `captureFrame` stores: the
 * simulation sets it at the separation and never writes into it, giving a
 * drone ship a new object when it stations it again (rigid/debris-runtime.ts),
 * and a copy in every stored frame would add 120–144 B of heap per recovered
 * stage per frame to what `FRAME_BYTES` (replay/recorder.ts) was fitted to.
 * The control system's record is shared the same way: the runtime builds a
 * new one at each step it flies (rigid/faults.ts `record`; a phase that
 * carries the state over, such as Apollo's, spreads it and keeps the record)
 * and nothing writes into it, so the frames `captureFrame` stores share it
 * with the simulation's state, and with a telemetry sample taken at the same
 * step. Every copy made here has its own (`ownFaults`). A live capture the
 * recorder hands back without storing it (`FlightRecorder.recordNow`) shares
 * all three with the simulation and with the stored frames.
 */
export function cloneFrame(f: VisualFrame): VisualFrame {
  return {
    ...f,
    ...(f.abort ? { abort: cloneAbort(f.abort) } : {}),
    ...(f.rendezvous ? { rendezvous: cloneRendezvous(f.rendezvous) } : {}),
    // C01: Apollo's state, every figure and body in it, and the parts dropped on the way up
    ...(f.apollo ? { apollo: copyPlain(f.apollo) } : {}),
    ...(f.jettisoned ? { jettisoned: { ...f.jettisoned } } : {}),
    // G08: with the failures and the FDIR's state
    rigid: ownFaults(cloneRigidTelemetry(f.rigid)),
    ...(f.eom ? { eom: cloneEom(f.eom) } : {}),
    r: clone(f.r),
    v: clone(f.v),
    dir: clone(f.dir),
    elements: { ...f.elements },
    maxQ: { ...f.maxQ },
    losses: { ...f.losses },
    stages: f.stages.map((s) => ({ ...s })),
    boosters: f.boosters.map((b) => ({ ...b })),
    debris: f.debris.map(cloneDebrisFrame),
  };
}

function blendAbort(a: AbortState | undefined, b: AbortState | undefined, u: number): AbortState {
  if (!a || !b) return cloneAbort((u < 0.5 ? a : b) ?? (a ?? b)!);
  const near = cloneAbort(u < 0.5 ? a : b);
  if (a.body !== b.body) return near;
  // C01: the retro-rockets (Mercury's, Vostok's TDU-1) blend like the other motors; they were once dropped here,
  // which put the TDU-1's plume out between stored frames ten seconds apart
  const retro = a.motors.retro !== undefined || b.motors.retro !== undefined ? { retro: mix(a.motors.retro ?? 0, b.motors.retro ?? 0, u) } : {};
  const tether = a.tether && b.tether ? { tether: { sphere: lerp(a.tether.sphere, b.tether.sphere, u), module: lerp(a.tether.module, b.tether.module, u) } } : {};
  return { ...near, drogue: mix(a.drogue, b.drogue, u), main: mix(a.main, b.main, u),
    ...(a.pilot !== undefined && b.pilot !== undefined ? { pilot: mix(a.pilot, b.pilot, u) } : {}),
    ...(a.heatFlux !== undefined && b.heatFlux !== undefined ? { heatFlux: mix(a.heatFlux, b.heatFlux, u) } : {}),
    ...tether,
    motors: { main: mix(a.motors.main, b.motors.main, u), control: mix(a.motors.control, b.motors.control, u),
      fairing: mix(a.motors.fairing, b.motors.fairing, u), softLanding: mix(a.motors.softLanding, b.motors.softLanding, u), ...retro } };
}

/** C01: a crew member's canopies and an entry's heat between two frames; the discrete flags from the earlier one. */
function blendDebrisExtras(d: DebrisFrame, o: DebrisFrame, u: number): Pick<DebrisFrame, 'crew' | 'entry'> {
  const out: Pick<DebrisFrame, 'crew' | 'entry'> = {};
  if (d.crew) out.crew = o.crew ? { ...d.crew, stabiliser: mix(d.crew.stabiliser, o.crew.stabiliser, u), main: mix(d.crew.main, o.crew.main, u),
    reserve: mix(d.crew.reserve, o.crew.reserve, u) } : { ...d.crew };
  if (d.entry) out.entry = o.entry ? { ...d.entry, heatFlux: mix(d.entry.heatFlux, o.entry.heatFlux, u),
    temperature: mix(d.entry.temperature, o.entry.temperature, u), massFraction: mix(d.entry.massFraction, o.entry.massFraction, u) } : { ...d.entry };
  return out;
}

/**
 * Height above WGS-84, 140 km, above which the simulation flies a coast with
 * no air: the vehicle's on the flight's coast (`propagateCoast`, simulation.ts), and a
 * spent stage counts as in orbit from it (sim/debris.ts). Below it drag slows
 * a falling body, and the two-body arc is not the path it flew. A height of
 * the point, as the flight's own switches read it (group (b)); the page's
 * frames carry no Earth, so the base's height with no turn (about 2 cm through
 * the pole), until a later group gives the replay its `earth`.
 */
const AIRLESS_HEIGHT = 140e3;

/**
 * Interpolate between two recorded frames for a seek to mission time `time`.
 *
 * Continuous quantities (altitude, speed, dynamic pressure, the classical
 * elements, the epoch) are blended linearly, angles along the shortest arc and
 * the body axis by slerp. Position and velocity follow the vehicle's arc
 * whenever both frames are coasting or in orbit — over a 30 s orbital
 * recording gap a straight line between two states passes a kilometre inside
 * the arc: for a point mass with its engine off at the earlier frame, the
 * Kepler solution propagated from that frame; for a vehicle with rigid
 * telemetry (six-DOF, flown with J2, or a docked spacecraft), and for a launch
 * escape or a capsule's return in flight ('abort'), the cubic through both
 * frames' states on a span under a quarter of its orbit's period, as in a
 * rendezvous and in Apollo. They are blended linearly otherwise: a point mass
 * under thrust, the span a burn begins in, a rigid vehicle's span of a quarter
 * of the orbit or more (only a hard-thinned recording leaves one), Vostok's
 * sphere on the ground.
 *
 * Everything discrete (status, ascent phase, stage/booster/fairing state, the
 * debris list, the event count) comes from the *earlier* frame: a state that
 * changes at an instant must not be shown before that instant. Debris
 * positions are still interpolated, so spent stages fall smoothly: a body that
 * coasts out of the air goes from one frame to the next the way the vehicle
 * does (`path`), or in a straight line if it fires its engines there; one in
 * the air on the cubic through both ends' states, falling or firing its engines
 * (a straight line over a span of 4,000 s or more). A body that comes down
 * inside the span, at the contact time its later frame carries (`impact.t`),
 * falls on the cubic to where it touched, firing or not, and from that instant,
 * which is now known, is the later frame's: down, as that frame has it.
 *
 * The result is a fresh frame, apart from each body's `visual`, which it shares
 * with the stored frame as `cloneFrame` does and which a caller must not write
 * to. The inputs are never mutated. The function is pure, so seeking twice to
 * the same time produces deep-equal frames.
 */
export function interpolateFrames(a: VisualFrame, b: VisualFrame, time: number): VisualFrame {
  const span = b.t - a.t;
  // Degenerate spans and a seek that lands on `a` itself still hand back a
  // *copy*: a shallow spread would share `elements`, `stages`, `debris` and
  // `maxQ` with the stored frame, which is the one thing the recording cannot
  // afford (see `cloneFrame`).
  if (!(span > 0)) return cloneFrame(a);
  const u = Math.max(0, Math.min(1, (time - a.t) / span));
  if (u <= 0) return cloneFrame(a);
  const hasRigid = !!a.rigid || !!b.rigid || a.debris.some(d => !!d.rigid) || b.debris.some(d => !!d.rigid);
  if (hasRigid && u >= 1) return cloneFrame(b);
  if ((a.rigid || b.rigid) && (!sameRigidConfiguration(a.rigid, b.rigid)
    || a.activeStageIndex !== b.activeStageIndex || a.payloadSeparated !== b.payloadSeparated
    || a.fairingAttached !== b.fairingAttached
    || a.stages.some((stage, i) => stage.id !== b.stages[i]?.id || stage.attached !== b.stages[i]?.attached)
    || a.boosters.some((booster, i) => booster.id !== b.boosters[i]?.id || booster.attached !== b.boosters[i]?.attached))) {
    // No meaningful continuous path connects two different CGs/body identities.
    // Event-pinned recording makes this hold at most the final pre-event interval.
    return { ...cloneFrame(a), t: a.t + span * u };
  }
  const dt = span * u;
  // the cubic between a body's states at the two frames (Apollo's craft below)
  const arc = (x: { r: Vec3; v: Vec3 }, y: { r: Vec3; v: Vec3 }) => hermite(x.r, x.v, y.r, y.v, u, span);
  // Which frames coast, by status. An escape or a return from orbit ('abort', sim/abort.ts) coasts in flight: each
  // change of its velocity is at a frame, an event's (a motor's or a canopy's, a retro-rocket's firing, the pack, the
  // hatch, the seat, the landing) or a change of the body it is (the capsule leaving the head section, held above).
  // Inside a span a retro-rocket burning out, a canopy filling or coming out of its reefing, and the air change only
  // its acceleration, which the cubic follows: Freedom 7 over the top of its arc, 10 s between frames, is 2.3 m off
  // it where the line is 128 m off. On the ground it keeps the line: Vostok's sphere, still 'abort' while its pilot
  // comes down, is at rest a step after its landing event, and the cubic through the landing's velocity is 8 m off.
  const coasting = (f: VisualFrame) => ({ coast: true, orbit: true, descent: f.descentPhase === 'coast',
    abort: f.abort?.phase !== 'landed' } satisfies Partial<Record<SimStatus, boolean>> as Partial<Record<SimStatus, boolean>>)[f.status];
  // A coast. A point mass with its engine off at the earlier frame: the flight's one coast from that frame,
  // `propagateCoast` in the field, which is how a coast above the air is flown (plan S20-WL, group (c): a Kepler arc
  // before, as the coast was), in an Earth of the app's one table (`TABLE_DATA`) built at the frame's own date: the
  // page holds no flight data, and the field turns with the table alone (display only, between recorded frames); a
  // span whose coast meets the ground takes the line. A six-DOF coast is flown in the field too, and a docked
  // spacecraft (rigid telemetry from the rendezvous) rides the station's port on the station's orbit: the cubic through both ends, as in a rendezvous,
  // whatever the engine read at the earlier frame (a cut-off's tail), since the cubic meets both ends' states. On
  // the straight line they sagged a kilometre under their orbit half way through a 30 s frame.
  // C01: Apollo between the Earth and the Moon is not on a Kepler arc about the Earth: the cubic through both ends,
  // six-DOF or not, whatever its engines read (the S-IVB's hydrogen vent puts a few hundred newtons on the thrust
  // through the parking orbit).
  const vehicleCoasts = !a.apollo && coasting(a) && coasting(b);
  // The vehicle's way from one state to the next, which a spent body coasting beside it shares (`coasts`), and so
  // does the station in a rendezvous or docked (`blendRendezvous`): one drawn on its arc beside one drawn on the
  // straight line, which sags v²Δt²/8R under it, parts from it — 115 m half way through a 10 s orbit frame, Blok I
  // below the Soyuz. Where the vehicle takes the line (a point mass under thrust, the span a burn begins in), so do
  // they, and the quarter-period bound below reads the vehicle's period for them too; a body that does not coast
  // takes it whatever the vehicle does. Every step change of velocity inside a coast is pinned to a frame: an
  // event's frames, a change of configuration (held above) or of status; the cubic, which follows both ends'
  // velocities, relies on that. A cut-off's tail or a small thrust running into a span is not pinned, and costs it
  // metres (25 m over Starship's 18 s cut-off span) where the line is hundreds. It is only for a span under a
  // quarter of the orbit's period: on a longer one the cubic swings out further than the line does (past a third of
  // a GTO's or a Molniya's period, a whole one of a circle), so it keeps the line. Above an eccentricity of about
  // 0.8, and on an escape, whose period is Infinity, it can swing out further inside a quarter too. Only a recording
  // thinned hard leaves such a span: the recorder thins a coast to a frame every ten minutes at most
  // (`MAX_COAST_GAP`), and further only once the rest of the flight is at a frame a minute; a six-DOF spacecraft
  // docked for 12,000 s once kept a span of 7,981 s.
  const earth = vehicleCoasts && !a.rigid && a.thrust <= 0 ? flightEarth(a.jd, TABLE_DATA) : null;
  const coasted = (ar: Vec3, av: Vec3): { r: Vec3; v: Vec3 } | null =>
    earth && earth.height(0, ar) > 0 ? propagateCoast(earth, { r: ar, v: av }, 0, dt) : null;
  const path = (ar: Vec3, av: Vec3, br: Vec3, bv: Vec3, coasts = true): { r: Vec3; v: Vec3 } =>
    (coasts && coasted(ar, av))
      || (coasts && ((vehicleCoasts && a.rigid && 4 * span < a.elements.period) || (a.status === 'rendezvous' && b.status === 'rendezvous') || (a.apollo && b.apollo))
        ? hermite(ar, av, br, bv, u, span) : { r: lerp(ar, br, u), v: lerp(av, bv, u) });
  const { r, v } = path(a.r, a.v, b.r, b.v);
  const ea = a.elements, eb = b.elements;
  const debris: DebrisFrame[] = a.debris.map((d) => {
    let other = b.debris.find((x) => x.id === d.id), w = u, s = span;
    const imp = d.impact ? { ...d.impact } : undefined;
    if (other && !other.alive && !d.alive && (other.r.x !== d.r.x || other.r.y !== d.r.y || other.r.z !== d.r.z)) {
      // C01: a body lying on the ground in both frames that the tracker carries round with the Earth (Gagarin,
      // his seat and his hatch beside the sphere, while the recording takes a frame every 30 s): turned with it
      // between them, not left where the earlier frame had it in space. One that stays put in both is as it was.
      return { ...cloneDebrisFrame(d), r: turnWithEarth(d.r, other.r, u) };
    }
    const tc = other?.impact?.t;
    if (d.alive && tc! >= a.t) {
      // It came down inside the span, at `impact.t` (only a body that has come down carries it). Held at its
      // earlier sample, it hung in the air for the rest of the span, up to 30 s while the vehicle coasts (a frame
      // every 10–30 s), 10 km from where it hit, and then was gone or stood on the ground. Now it falls to where it
      // touched, arriving then, and from then on is the later frame's, on the ground: where that frame has it,
      // turned back with the Earth from the instant that frame's state is for (`restT`) to the one drawn. Its
      // velocity there, the cubic's end, is the later frame's as it stands: a crash's at the impact; for a body
      // the simulation turns with the Earth once down, the ground's, off what it was at the contact by its
      // touchdown speed (a landed stage's 3–5 m/s, Vostok-1's pieces' 13–76 m/s). That puts the drawing up to 2.4 m
      // and 12.4 m off on the watch missions, growing about 0.15 × that speed × the time to the contact.
      const o = other!, at = o.restT ?? tc!;
      const back = (t: number) => quatRotate(quatFromAxisAngle(v3(0, 0, 1), OMEGA_EARTH * Math.min(0, t - at)), o.r);
      if (dt >= tc! - a.t) return { ...cloneDebrisFrame(o), r: back(a.t + dt) };
      w = dt / (s = tc! - a.t);
      other = { ...o, r: back(tc!) };
    } else if (!other || !other.alive || !d.alive || ((d.rigid || other.rigid) && !sameRigidConfiguration(d.rigid, other.rigid))) {
      return cloneDebrisFrame(d);
    }
    // out of the air at both ends
    const rigid = ownFaults(interpolateRigidTelemetry(d.rigid, other!.rigid, w)),
      out = geodeticFromEcef(d.r).h > AIRLESS_HEIGHT && geodeticFromEcef(other!.r).h > AIRLESS_HEIGHT;
    return {
      ...d,
      rigid,
      // Out of the air at both ends and firing at neither, it coasts: the vehicle's way; firing (a boostback), the
      // line. In the air at either end it falls, its path bent and its speed cut by drag inside the span (a Sputnik
      // booster from 2.3 to 0.3 km/s in 30 s): the cubic through both ends' states keeps it on that path, where the
      // straight line cut up to 10 km off it. It meets both samples. So does one under a recovery burn there (owner,
      // 2026-10-31): an entry burn, or a landing burn slowing it evenly to the ground, 3 m off at Starship's tower
      // where the line was 145 m; the cubic runs past a sample only past an end's speed three times the span's mean.
      // Alive at both ends and in the air over a span of 4,000 s or more, the line too. Only a recording thinned far
      // past its budget leaves one, and the watch missions' falls got none even thinned to a 1,500-frame budget, so
      // the body in it is circling the Earth with its perigee in the air, kept in orbit (perigee > 120 km) or
      // decaying. Over half an eccentric orbit, or about one period of a low one, the cubic swings such a body out
      // further than the line; under 4,000 s it is closer on average. One that comes down inside the span keeps the
      // cubic to where it touched (above), which the line, over the whole span, would not reach by then.
      ...((span < 4e3 || s < span) && !out
        ? hermite(d.r, d.v, other!.r, other!.v, w, s) : path(d.r, d.v, other!.r, other!.v, out && !d.burning && !other!.burning)),
      dir: rigid ? quatRotate(rigid.attitudeQ, { x: 1, y: 0, z: 0 }) : slerp(d.dir, other!.dir, w),
      pressure: mix(d.pressure ?? 0, other!.pressure ?? 0, w),
      recovery: d.recovery && copyPlain(d.recovery),
      impact: imp,
      ...blendDebrisExtras(d, other!, w),
    };
  });
  const rigid = ownFaults(interpolateRigidTelemetry(a.rigid,b.rigid,u));
  // C01: Apollo's state from the earlier frame, copied like the rest of it; Columbia beside Eagle, and the ascent
  // stage beside Columbia after its jettison, each on its own arc
  const apollo = a.apollo && copyPlain(a.apollo);
  if (apollo) for (const k of ['csm', 'ascentStage', 'serviceModule'] as const) {
    const p = apollo[k], q = b.apollo?.[k];
    if (p && q) apollo[k] = arc(p, q);
  }
  const samePropulsion = a.stages.every((stage, i) => stage.burning === b.stages[i]?.burning
    && stage.ignited === b.stages[i]?.ignited && stage.engineFraction === b.stages[i]?.engineFraction)
    && a.boosters.every((booster, i) => booster.burning === b.boosters[i]?.burning);
  return {
    ...a,
    // the escape's flags and parachutes step, its motors blend
    ...(a.abort || b.abort ? { abort: blendAbort(a.abort, b.abort, u) } : {}),
    ...(a.rendezvous || b.rendezvous ? { rendezvous: blendRendezvous(a.rendezvous, b.rendezvous, u, span, path) } : {}),
    ...(apollo ? { apollo } : {}),
    ...(a.jettisoned ? { jettisoned: { ...a.jettisoned } } : {}),
    rigid,
    // E02: the left frame's step, copied like everything else handed out.
    ...(a.eom ? { eom: cloneEom(a.eom) } : {}),
    t: a.t + dt,
    r,
    v,
    dir: rigid ? quatRotate(rigid.attitudeQ, {x:1,y:0,z:0}) : slerp(a.dir, b.dir, u),
    throttle: samePropulsion ? mix(a.throttle, b.throttle, u) : a.throttle,
    thrust: samePropulsion ? mix(a.thrust, b.thrust, u) : a.thrust,
    mass: mix(a.mass, b.mass, u),
    altitude: mix(a.altitude, b.altitude, u),
    altitudeAGL: mix(a.altitudeAGL, b.altitudeAGL, u),
    airspeed: mix(a.airspeed, b.airspeed, u),
    speed: mix(a.speed, b.speed, u),
    vz: mix(a.vz, b.vz, u),
    q: mix(a.q, b.q, u),
    mach: mix(a.mach, b.mach, u),
    gLoad: mix(a.gLoad, b.gLoad, u),
    pressure: mix(a.pressure, b.pressure, u),
    theta: mix(a.theta, b.theta, u),
    jd: mix(a.jd, b.jd, u),
    lat: mix(a.lat, b.lat, u),
    lon: mixLon(a.lon, b.lon, u),
    downrange: mix(a.downrange, b.downrange, u),
    pitchCmd: mix(a.pitchCmd, b.pitchCmd, u),
    dvRemaining: mix(a.dvRemaining, b.dvRemaining, u),
    elements: {
      a: mix(ea.a, eb.a, u),
      e: mix(ea.e, eb.e, u),
      i: mixAngle(ea.i, eb.i, u),
      raan: mixAngle(ea.raan, eb.raan, u),
      argp: mixAngle(ea.argp, eb.argp, u),
      nu: mixAngle(ea.nu, eb.nu, u),
      energy: mix(ea.energy, eb.energy, u),
      h: mix(ea.h, eb.h, u),
      u: mixAngle(ea.u, eb.u, u),
      periapsisAlt: mix(ea.periapsisAlt, eb.periapsisAlt, u),
      apoapsisAlt: mix(ea.apoapsisAlt, eb.apoapsisAlt, u),
      period: mix(ea.period, eb.period, u),
    },
    // the loss budget only ever grows, so a linear blend is both monotonic and
    // the physically right answer between two samples
    losses: {
      dvThrust: mix(a.losses.dvThrust, b.losses.dvThrust, u),
      gravity: mix(a.losses.gravity, b.losses.gravity, u),
      drag: mix(a.losses.drag, b.losses.drag, u),
      steering: mix(a.losses.steering, b.losses.steering, u),
    },
    // discrete state: the earlier frame, copied so the recording stays immutable
    stages: a.stages.map((s) => ({ ...s })),
    boosters: a.boosters.map((s) => ({ ...s })),
    maxQ: { ...a.maxQ },
    debris,
  };
}
