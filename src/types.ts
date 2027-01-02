/**
 * Shared type definitions for vehicle, site, orbit and payload data.
 * All masses in kg, lengths in m, thrust in N, Isp in s, angles in degrees
 * unless the field name says otherwise.
 */

export interface EngineSpec {
  name: string;
  count: number;
  /** Sea-level thrust per engine, N */
  thrustSL: number;
  /** Vacuum thrust per engine, N */
  thrustVac: number;
  ispSL: number;
  ispVac: number;
  /** Minimum throttle fraction (1 = fixed thrust) */
  minThrottle?: number;
  /** Solid motor: cannot be shut down or throttled */
  solid?: boolean;
  /**
   * Solid motors: the thrust at ignition / mean thrust. The mean thrust is what
   * `thrustVac` carries (so that propellant / mass flow reproduces the published
   * burn time), and this is the head of the regressive profile the simulation
   * flies on top of it: the published peak where nothing says when it comes, the
   * published lift-off thrust or curve where there is one (src/data/parts.ts, SOLID MOTORS).
   * Default 1.2, the value every solid used before the field existed.
   */
  peakFactor?: number;
  /**
   * Solid motors: the published thrust history itself, [s after ignition, thrust] in time order from 0 to the end of the
   * burn, straight between two points. Only its shape is flown, in place of `peakFactor`'s falling ramp: `thrustVac` stays
   * the mean, so the unit is free and the burn time is the grain's, as for every solid. For a motor whose thrust rises
   * before it falls, which no ramp gives (Ariane 5's P230, src/data/vehicles.ts).
   */
  thrustCurve?: [number, number][];
  /**
   * The engine has no sea-level operating point at all (an RL10 nozzle would not
   * flow full at sea level) and never ignites inside the atmosphere. Its
   * `thrustSL` / `ispSL` fields are placeholders, not data: with this flag set
   * the model uses the vacuum figures everywhere and never lets the invented
   * sea-level pair reach a trajectory.
   */
  vacuumOnly?: boolean;
  /**
   * Start-up transient: time from ignition to full thrust, s. Defaults to
   * `LIQUID_STARTUP_S` / `SOLID_STARTUP_S` in src/physics/vehicle.ts.
   */
  startupS?: number;
  /**
   * Shutdown tail-off: time constant of the exponential thrust decay after the
   * engine is shut down or runs dry, s. Defaults to `LIQUID_TAILOFF_S` /
   * `SOLID_TAILOFF_S`.
   */
  tailoffS?: number;
}

export interface BoosterGroupSpec {
  id: string;
  name: string;
  count: number;
  dryMass: number;
  propellantMass: number;
  engine: EngineSpec;
  diameter: number;
  length: number;
  /** Ignition time after liftoff, s (air-lit boosters) */
  igniteAt?: number;
  /** Delay between burnout and jettison, s */
  sepDelay?: number;
  color?: string;
  /** Conical top (Soyuz-style) */
  conicalTop?: boolean;
  /** Vertical offset of the booster base relative to the core base, m */
  baseOffset?: number;
  /**
   * Planned thrust levels, s after liftoff, in time order: from `t` on the
   * engines run at `level` of full thrust and flow, and a level of 0 is their
   * cut-off by command, with propellant still aboard. The R-7's strap-ons step
   * down to an intermediate level a few seconds before it ("two level thrust
   * throttling", Arianespace Soyuz CSG User's Manual).
   */
  thrustSteps?: { t: number; level: number }[];
  finalThrust?: FinalThrustSpec;
}

/**
 * The final thrust stage an engine is taken to before its cut-off: down to `level` of full thrust and flow over `ramp` s, at
 * it for `hold` s, begun when what is left in the tanks is just what the two burn. The RD-191 of Angara's URM-1 goes to 38 %
 * in 8 s and is shut down 3 s later (Novosti Kosmonavtiki 02/2015).
 */
export interface FinalThrustSpec { level: number; ramp: number; hold: number }

/**
 * A planned change in a stage's engines partway through its burn (roadmap
 * C01: the Saturn V), s after the stage's first ignition: engines shut down
 * early — the centre engine of the S-IC and the S-II, cut off to hold the
 * acceleration down — or a shift of the mixture ratio that trades thrust for
 * specific impulse, as the S-II's J-2s flew from about T+498 s. A `mixture` with
 * the specific impulse unchanged is a throttle setting, the first of them at
 * the ignition: Electron's second stage, whose pumps run on batteries.
 */
export interface EngineEvent {
  t: number;
  /** engines shut down, by their index in the stage's layout (src/data/engine-layout.ts) */
  shutdown?: number[];
  /** a new operating point per engine: vacuum and sea-level thrust, N, and specific impulse, s */
  mixture?: { thrustVac: number; thrustSL: number; ispVac: number; ispSL: number };
}

/** How a hot-staged stage lights (`StageSpec.hotStage`). */
export interface HotStageSpec {
  /** s before the stage below is shut down by command (its `cutoffAt`) that this stage lights */
  leadS: number;
}

export interface StageSpec {
  id: string;
  name: string;
  dryMass: number;
  propellantMass: number;
  engine: EngineSpec;
  diameter: number;
  length: number;
  /** Can be shut down and re-ignited in flight */
  restartable?: boolean;
  /** Seconds between cutoff of the previous stage and separation */
  sepDelay?: number;
  /** Seconds between separation and ignition of this stage (not read for a `hotStage`) */
  ignitionDelay?: number;
  /**
   * The stage lights while still attached to the stage below and fires through
   * the open truss between them (hot staging, as the R-7's Blok I does). It
   * lights `leadS` s before the stage below is shut down, on that stage's
   * `cutoffAt` integrator; the stage below stays the active one, tails off
   * attached and separates `sepDelay` s after its cut-off. Absent: the stage
   * lights `ignitionDelay` s after the separation.
   */
  hotStage?: HotStageSpec;
  /** Throttle fraction of this stage while parallel boosters are attached */
  throttleWithBoosters?: number;
  /**
   * How long after its ignition the core goes to `throttleWithBoosters`, s; absent, twenty seconds (`THROTTLE_WITH_BOOSTERS_AFTER_S`).
   * The ascent plan (ascent-plan.ts) takes the core as throttled already, so a time after the closed loop starts is flown but not planned.
   */
  throttleWithBoostersAfter?: number;
  /** How long the core takes to go down to `throttleWithBoosters`, s; absent, at once. */
  throttleWithBoostersRamp?: number;
  /** The core back to full thrust: begun `delay` s after the last strap-on has gone, over `ramp` s; absent, at once at their cut-off. */
  throttleUpAfterBoosters?: { delay: number; ramp: number };
  /**
   * A tank the stage empties first and drops: its share of `propellantMass`, and its own mass, part of `dryMass`, kg. The
   * Briz-M sheds its ring tank between two burns; the model lets it go the moment it is empty, burning or not.
   */
  dropTank?: { propellant: number; mass: number };
  finalThrust?: FinalThrustSpec;
  boosters?: BoosterGroupSpec[];
  color?: string;
  accentColor?: string;
  /**
   * How the stage is drawn when it is not a plain cylinder (render only):
   * `r7Core` is the R-7 family's Blok A, tapering to its engines below the
   * booster tips and topped by the open truss the next stage fires through;
   * `r7Upper` is Blok I, whose aft skirt falls away after staging.
   */
  profile?: 'r7Core' | 'r7Upper';
  /** Simple visual hints */
  fins?: boolean;
  gridFins?: boolean;
  legs?: boolean;
  flaps?: boolean;
  /** Engine nozzle length for visuals */
  nozzleLength?: number;
  /** Synthetic stage representing the spacecraft's own propulsion */
  isSpacecraft?: boolean;
  /** planned engine shutdowns and mixture shifts during the burn, in time order (C01) */
  engineEvents?: EngineEvent[];
  /**
   * Shut down by command at this mission time, s after liftoff, with propellant
   * still aboard, unless it has run dry first: the R-7 core's GK-2 command at
   * T+285.05 s. Absent: the stage burns until its depletion sensor trips.
   */
  cutoffAt?: number;
  /**
   * Parts dropped during this stage's burn, s after its first ignition, in time
   * order (C01: the Saturn V's S-II aft interstage ring, off 28 s into the S-II's
   * burn, and the Apollo escape tower six seconds later): an `interstage` comes
   * off this stage's dry mass, a `tower` off the payload's. An `aftSkirt` comes
   * off this stage's dry mass too: the Soyuz third stage's aft section, which
   * falls away in three segments after the core has gone. So do `batteries`:
   * the two spent packs of Electron's second stage.
   */
  jettisons?: { t: number; mass: number; part: 'interstage' | 'tower' | 'aftSkirt' | 'batteries' }[];
}

export interface FairingSpec {
  mass: number;
  diameter: number;
  length: number;
  /** Jettison altitude, m */
  sepAltitude: number;
  /**
   * Published jettison time, s after liftoff, for an operator who releases the
   * fairing on the mission timeline rather than on a heating placard.
   *
   * This replaces a per-vehicle `heatFluxLimit` (review follow-up). That field
   * was documented as "the free-molecular heating rate the operator releases
   * the fairing at", with the industry 0.1 BTU/ft²·s (1135 W/m²) as the fleet
   * default — but the four values that shipped were Ariane 64 = 900, Vega-C =
   * 75, Long March 2D = 50 and H-IIA 202 = 14 W/m². The last three are 15×, 23×
   * and 81× below the standard criterion (about 0.0012 BTU/ft²·s for the
   * H-IIA), which is not a placard any operator flies; they had been back-solved
   * from the jettison times they were supposed to predict, and a physical
   * criterion bent by 80× is a fitted constant wearing a physicist's coat.
   *
   * So the mechanism is modelled instead of the criterion being bent. These
   * operators publish a jettison time and fly it, and docs/PHYSICS.md already
   * conceded exactly that for Soyuz. A vehicle with no published callout keeps
   * the physical placard — `FAIRING_HEAT_FLUX_LIMIT`, unmodified — and the
   * altitude floor still applies to both, so a trajectory that is still deep in
   * the atmosphere at its published time does not shed the fairing there.
   */
  sepTime?: number;
  /**
   * The time from a launch site whose drop zones set another one than `sepTime`, s after liftoff by site id: Soyuz-2.1b keeps its
   * fairing past its core's separation from Baikonur and drops it before from Vostochny and Kourou. Taken by `openTopVehicle`.
   */
  sepTimeBySite?: Record<string, number>;
  /**
   * Jettison a fixed time after a named stage first ignites, for an operator
   * whose published rule ties the fairing to the sequence rather than to the
   * clock or to a heating placard. Khrunichev's vehicles drop it early in
   * third-stage flight: Proton-M "typically at 348 s", ten seconds after the
   * third stage's main engine lights at 338 s, with the time "constrained to
   * occur so that fairing hardware will impact in designated areas" (ILS,
   * Proton Mission Planner's Guide, Rev. 7, 2009, §2.3.1 and §2.4.2); on
   * Angara-A5 "at the initial phase of Stage III operation" (ILS, 23 December
   * 2014), twelve after the URM-2 lights in the plan of flight 2. A trajectory
   * that ignites that stage late carries the fairing later, as the real one
   * would. The altitude floor applies as for `sepTime`.
   */
  sepAfterIgnition?: { stage: string; delay: number };
  /**
   * Height of the fairing's own lower cone, m, down to the diameter of the
   * stage it stands on, counted in `length`: that stage then carries no
   * interstage adapter of its own. Soyuz-2.1a's payload sections include
   * their short flare down to Blok I.
   */
  adapter?: number;
  /** Length of its nose, m, counted in `length` (drawing only); absent, 48 % of the fairing */
  noseLength?: number;
  color?: string;
}

/**
 * How a launcher flies one kind of payload where that differs from how it
 * flies everything else (`VehicleSpec.crewedProfile`, `cargoShipProfile`):
 * Soyuz-2.1a's crewed payload section, its cyclogram and its stored
 * programme, or the Progress cargo flight's programme.
 */
export interface VehicleProfile {
  /** the payload section's fairing, in place of the vehicle's */
  fairing?: FairingSpec;
  /** guidance values that replace the vehicle's own (its stored pitch programme) */
  guidanceDefaults?: Partial<GuidanceParams>;
  /** per stage, by index: fields of its cyclogram that replace the stage's own */
  stages?: (Partial<Pick<StageSpec, 'cutoffAt' | 'sepDelay' | 'hotStage' | 'jettisons'>> | null)[];
}

export interface VehicleSpec {
  id: string;
  name: string;
  country: string;
  manufacturer: string;
  height: number;
  /** Reference payload capability for the info panel, kg */
  payloadLEO: number;
  payloadGTO: number;
  payloadSSO?: number;
  /** Fairing, or null for an integrated payload bay (Starship) */
  fairing: FairingSpec | null;
  /** The launch escape system a crewed launch carries (roadmap G06): Soyuz's tower and fairing motors. */
  escapeSystem?: 'soyuz';
  /**
   * What a crewed launch flies in place of the vehicle's own: Soyuz-2.1a's
   * crewed payload section (11S517A3) and its cyclogram and programme, where
   * the vehicle itself is its cargo configuration (11S517A2, Progress MS).
   * Applied by `openTopVehicle` for a crewed satellite.
   */
  crewedProfile?: VehicleProfile;
  /**
   * What a cargo ship to the station flies in place of the vehicle's own
   * (`SatelliteSpec.cargoShip`): Soyuz-2.1a's Progress MS programme. Applied
   * by `openTopVehicle`.
   */
  cargoShipProfile?: VehicleProfile;
  /**
   * A payload flown in the open on top of the last stage instead of inside the
   * fairing (Crew Dragon; roadmap C01): its outer shape, which is then the
   * stack's nose. Never in the catalogue; set by `missionVehicle`, which also
   * leaves the fairing off.
   */
  exposedPayload?: { diameter: number; length: number; noseLength: number };
  /** Serial stages in burn order (stage[0] is the first stage) */
  stages: StageSpec[];
  /** Launch site ids this vehicle can fly from */
  sites: string[];
  /** Structural dynamic-pressure limit, Pa */
  maxQ: number;
  /** Acceleration limit enforced by throttling, m/s^2 */
  maxAccel: number;
  /** Throttle bucket around max-Q for the first stage */
  maxQThrottle?: { qStart: number; qEnd: number; throttle: number };
  /**
   * The throttle the first stage flies against mission time, [s, share of full thrust], straight between the points and held outside them, where the vehicle's
   * flights show it; `maxQThrottle` is not used with it. An ascent designed for its mission has its own (`AscentDesign.boostThrottle`).
   */
  boostThrottle?: readonly (readonly [number, number])[];
  /** First stage recovery option */
  recoverable?: boolean;
  /** Fraction of first-stage propellant reserved for recovery */
  recoveryReserve?: number;
  /**
   * Fraction reserved instead when the stage flies back to a landing zone near
   * the launch site: the boostback burn that turns it round costs more than
   * the entry and landing burns of a downrange landing.
   */
  returnReserve?: number;
  /** Default guidance overrides (kick angle etc.) */
  guidanceDefaults?: Partial<GuidanceParams>;
  /**
   * Further overrides when the vehicle flies as a rigid body. A point mass can
   * pitch over at any angle of attack; a real airframe, and the six-DOF model,
   * cannot hold much more than its trim authority allows through max-Q, so a
   * programme tuned on the point mass can hand a weak upper stage a flatter
   * trajectory than it needs (docs/SIXDOF-ACCEPTANCE.md).
   */
  guidanceDefaultsSixDof?: Partial<GuidanceParams>;
  /**
   * How fast it turns over by what it carries, [payload kg, deg/s] in rising payload, in place of the `maxTurnRate` of
   * its guidance: straight between two points, held past either end (`turnRateFor`, src/physics/defaults.ts).
   */
  turnRateByPayload?: [number, number][];
  /**
   * Its ascent guidance steers into the target orbit's own plane when the
   * mission fixes its RAAN, the distance and the speed out of it brought to
   * zero together (C01: the Saturn V's iterative guidance flew to a descending
   * node set by the day's lunar geometry, yawing up to 274 m/s across its
   * launch plane, AS-506 flight evaluation report Table 4-5; Vostok-K, whose
   * lateral stabilization and radio control held the firing plane set at the
   * pad, Siddiqi, *Challenge to Apollo*, pp. 130 and 137). Absent: the plane
   * through wherever the vehicle is, with the target inclination — the rule for
   * every other launcher, whose plane is set by the moment of liftoff.
   */
  targetPlane?: boolean;
  /** Reference drag area override (m^2); default from max diameter */
  dragArea?: number;
  /** Crewed launches supported */
  crewCapable?: boolean;
  /**
   * The first stage's and its strap-ons' burn on the pad before the modelled
   * ignition at T−2.5 s, s of full flow: the R-7's engines run at intermediate
   * levels for about 20 s before liftoff (Arianespace, Soyuz CSG User's
   * Manual, §A5), which the model takes off their loads at ignition. Absent: 0.
   */
  padBurnS?: number;
  /**
   * What its upper stage is loaded with, kg, for an orbit whose apogee is no higher than `apogee`, m, and that the site launches
   * into with no more than half a degree of its plane left to turn: more would only be weight on the way up, and is not loaded. Its full load for every other orbit. Taken by
   * `openTopVehicle`.
   */
  lowOrbitLoad?: { stage: string; propellant: number; apogee: number };
  notes?: string;
  /**
   * S02: a custom vehicle's origin, the id of the catalogue vehicle it was
   * made from (a copy, or a remix in roadmap D02). What a spec does not carry
   * and the code looks up by vehicle id — the six-DOF tables of that hardware
   * (its RCS installation, its trim share, which of its stages fly home), the
   * flight to the station, the drawing's livery and plume, the localized stage
   * names — are that vehicle's (`vehicleDataId`). Absent, a custom vehicle gets
   * the generic behaviour there. Catalogue vehicles never set it.
   */
  derivedFrom?: string;
}

export interface LaunchSiteSpec {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  altitude: number;
  /** Minimum inclination reachable given range-safety azimuth limits, deg */
  minInclination: number;
  /** Allowed launch azimuth range (deg, clockwise from north) */
  azimuthMin: number;
  azimuthMax: number;
  /** Time zone label used for the info panel */
  tz: string;
}

export type OrbitKind = 'circular' | 'elliptical';

/** A transfer burn flown from the parking orbit at a set time, onto a given conic (C01). */
export interface InjectionSpec {
  /** mission time of the restart, s */
  time: number;
  /**
   * The conic the injection leaves the stack on, once the engine's thrust has
   * decayed: its vis-viva energy, v² − 2μ/r (m²/s²), eccentricity, and where
   * it lies — inclination, node (RAAN from the mean equinox of date) and
   * argument of perigee, deg.
   */
  c3: number;
  eccentricity: number;
  inclination: number;
  raan: number;
  argPerigee: number;
  /** the restarted engine's operating point, each, when it differs from the first burn's */
  thrustVac?: number;
  ispVac?: number;
  /** a change of mixture ratio during the burn: its mission time, s, and the operating point after it */
  mixture?: { t: number; thrustVac: number; ispVac: number };
  /**
   * The stage's propulsive vent while it coasts in the parking orbit: its
   * thrust along the flight path, N, piecewise linear in mission time
   * ([t s, N]; nothing outside the points), and the mass the coast loses by
   * it, kg.
   */
  vent?: { thrust: [number, number][]; mass: number };
  /** what the spacecraft does after it, mission times, s (Apollo: separation, docking, extraction) */
  sequence?: { panels: number; separation: number; docking: number; extraction: number };
}

export interface OrbitSpec {
  id: string;
  name: string;
  /** Perigee altitude, m */
  perigee: number;
  /** Apogee altitude, m */
  apogee: number;
  /** Inclination, deg. 'sso' = sun-synchronous value, 'site' = minimum for the launch site. */
  inclination: number | 'sso' | 'site';
  /** Argument of perigee, deg (elliptical only) */
  argPerigee: number;
  /** RAAN targeting mode */
  raanMode: 'free' | 'fixed' | 'iss' | 'ltan';
  /** Fixed RAAN, deg (raanMode = 'fixed') */
  raan?: number;
  /** Local time of ascending node, hours (raanMode = 'ltan') */
  ltan?: number;
  /**
   * A trajectory that comes back down rather than an orbit: the perigee is
   * below the ground (a negative altitude). The ascent is cut off on the
   * apsides of that ellipse, the flight is judged there, and the last stage
   * then flies itself back to the surface — Starship's ship on its test
   * flights, 213 × −15 km. Only a vehicle whose last stage can fly that
   * return (`StageSpec.flaps`) is given one.
   */
  suborbital?: boolean;
  /**
   * Fly the southbound of the two launch solutions (descending node over the
   * site) whatever the site's custom — Mercury-Redstone 3's 105° heading out
   * of the Cape (C01). Absent: `launchDirection` chooses.
   */
  descending?: boolean;
  /**
   * An injection from this orbit, which is then a parking orbit (C01: Apollo's
   * translunar injection): the last stage relit at `time` and flown onto the
   * conic the flight left on (`src/physics/sim/apollo.ts`).
   */
  /**
   * The launch azimuth flown, deg east of north in the inertial frame at the
   * pad, when the mission's own is known (C01: the Saturn V's flight azimuth,
   * which its guidance set for the day's lunar geometry); absent, the one the
   * inclination asks for.
   */
  flightAzimuth?: number;
  injection?: InjectionSpec;
  /**
   * A return from this orbit (C01: Vostok-1): the spacecraft's retro
   * sequence started at mission time `time`, s (Vostok's TDU-1 pressurising
   * command, its launch command `retro.starts` later), and its descent
   * capsule flown home (`SatelliteSpec.descent`, src/physics/rigid/escape.ts).
   * `wind` names the wind measured that day over the landing area
   * (`MEASURED_WINDS`, src/data/measured-winds.ts), which the return and
   * everything it lets go of fly in, in place of the flight's own air, while
   * the record's time span lasts.
   */
  deorbit?: { time: number; wind?: string };
  /**
   * The orbit the ascent's guidance was set for, when the flight was left in
   * another (C01: Vostok-1, planned 168 × 230 km, flown 168 × 314 km). The
   * ascent is aimed and cut off on these apsides (each one given replaces the
   * orbit's own); the flight is judged on `perigee` and `apogee`.
   */
  aim?: { perigee?: number; apogee?: number };
  /**
   * The last stage's cut-off command did not pass and a backup stopped it late
   * (C01: Vostok-1, Baturin 2021): at the cut-off decision the stage burns on,
   * its attitude held, until `dv` m/s more has been gained, then shuts down.
   */
  backupCutoff?: { dv: number };
  /**
   * The perigee and apogee given (and the `aim`'s) are the lowest and highest
   * heights the orbit reaches, not one instant's conic (C01: Vostok-1, whose
   * figures are the Soviet reports' least and greatest distance from the
   * Earth): the ascent is cut off on, and the flight judged on, the extremes of
   * the next revolution in the flight's field (`physicalApsides`) in both
   * models. Since plan S20-WL's group (c) every flight is cut off and judged on
   * them as its orbit nears the aim (`AscentMonitor.measured`); before, absent,
   * the ascent was cut off on the osculating conic and a point-mass flight
   * judged on it — which, cut off at 63° N, put the apogee 18 km under the
   * extreme the orbit then reaches.
   */
  extremes?: boolean;
  description: string;
}

export type SatelliteKind =
  | 'comsat'
  | 'earthObs'
  | 'weather'
  | 'navigation'
  | 'science'
  | 'cubesats'
  | 'starlink'
  | 'crew'
  | 'crewDragon'
  | 'ps1'
  | 'vostok'
  | 'mercury'
  | 'apollo';

export interface SatelliteSpec {
  id: string;
  kind: SatelliteKind;
  name: string;
  mass: number;
  /** Typical orbit preset id */
  typicalOrbit: string;
  description: string;
  crewed?: boolean;
  /** A cargo ship to the station (Progress MS), which its launcher flies its own way (`VehicleSpec.cargoShipProfile`) */
  cargoShip?: boolean;
  /** On-board propulsion used for orbit raising once the launcher is spent */
  propulsion?: { thrust: number; isp: number; propellantFraction: number };
  /** Approximate body dimensions for visuals, m */
  size?: { width: number; height: number; depth: number };
  /**
   * Flies in the open, not in the fairing (Crew Dragon, roadmap C01): the
   * outer diameter and length the launcher's nose becomes, and the length of
   * its tapering top (the capsule).
   */
  exposed?: { diameter: number; length: number; noseLength: number };
  /** The only vehicles that carry it, when not every one does */
  carriers?: string[];
  /**
   * A capsule that comes home on its own parachutes from a suborbital flight
   * (C01: Mercury), which lets a vehicle with no ship to fly home take one;
   * or from orbit, when the orbit has a `deorbit` (Vostok).
   */
  descent?: 'mercury' | 'vostok';
  /**
   * Rides the last stage into orbit and stays on it: the Apollo spacecraft
   * stayed on the S-IVB through the parking orbit (C01), where every other
   * payload is let go 15 s after the target orbit is reached.
   */
  staysAttached?: boolean;
  /**
   * Seconds from reaching the orbit to the spacecraft's release, when it is
   * not the 15 s every other payload waits (C01: Vostok, ten seconds after
   * Blok E's cut-off, ESA).
   */
  separationDelay?: number;
  /**
   * The satellite's own drag and sunlight figures for the orbit it is handed
   * on in (S03, src/orbit/handoff.ts; roadmap D06, Phase 4 map §2.6): its mean
   * cross-section, m² (one area serves drag and sunlight pressure alike,
   * src/physics/propagator/forces.ts), its drag coefficient and its
   * radiation-pressure coefficient. Each one absent is the payload class's
   * estimate (`spacecraftFor`, src/physics/propagator/spacecraft.ts). No
   * catalogue entry has them, so no built-in flight changes (Principle 7); a
   * designed satellite does.
   */
  area?: number;
  cd?: number;
  cr?: number;
  /**
   * The catalogue satellite a custom one was made from (roadmap D06, Phase 4
   * map §2.6 c): a D06 template's origin, or a copy. Nothing is looked up by
   * it — a satellite flies by its kind and its own figures, and a custom
   * satellite's name is the designer's text, never translated — except that
   * only a copy of a crewed catalogue satellite may say `crewed`
   * (src/config/satellite-spec.ts), as only a copy of the Soyuz may carry its
   * escape system. Catalogue satellites never set it.
   */
  derivedFrom?: string;
  /**
   * The body's section across the launcher's axis, for the fairing-fit
   * estimate (roadmap D06, Phase 4 map §2.6 c; src/config/satellite-spec.ts
   * `fairingFit`): `'box'`, a designed satellite's bus, a rectangle of its
   * width and depth whose corners reach out to its diagonal (a 4 × 4 m box
   * needs 5.66 m across). Absent, the body is taken as round, the larger of
   * its width and depth across, as every catalogue satellite is (a sphere, a
   * capsule, a bus under its arrays folded round it), so no built-in
   * pairing's verdict changes. Nothing in the flight reads it.
   */
  crossSection?: 'box';
}

/**
 * What an ascent designed for its mission (`designAscent`, src/physics/ascent-design.ts) flies differently from a
 * vehicle's own guidance (plan S20-LV, LV-3a). Its presence in a saved mission is the mark that the profile was designed:
 * neither flown nor fitted. Absent: every rule as before.
 */
export interface AscentDesign {
  /** the dynamic pressure, Pa, under which the gravity turn hands over to the closed loop, after T+60 s and above 25 km */
  handoverQ: number;
  /** the flight goes straight to the target's own perigee, and the explicit guidance's burn is cut off on the orbit's energy */
  direct?: boolean;
  /** on the way to a high transfer, the ascent ends on a circular parking orbit, not on an ellipse part of the way up */
  parking?: boolean;
  /** the last stage's throttle on the way up, a share of its full thrust: a light payload's one long burn to the target */
  throttle?: number;
  /** the mission time that burn is throttled from, s, at full thrust before it; absent, throttled throughout */
  throttleFrom?: number;
  /** once the dynamic pressure has fallen below `belowQ`, Pa, the first stage flies its nose this far above the airflow, deg, and brings it back over its last 6 s, before the cut-off, to what `atStaging` allows, deg (to the airflow without it) */
  noseUp?: { deg: number; belowQ: number; atStaging?: number };
  /** the first stage brings a nose that the closed loop holds off the airflow back to it over its last 6 s, as `noseUp` does with its own */
  noseDown?: boolean;
  /**
   * the pitch above the horizon of the first stage's gravity turn against its speed over the ground, [m/s, deg], straight between the points: that of the
   * nominal flight the search flew. Flown in place of the turn's own, which carries every early departure from the nominal flight on and makes it larger.
   * Its first speed is where that flight's pitch-over ended, and no other's lasts beyond it.
   */
  turnPitch?: readonly (readonly [number, number])[];
  /** the first stage's throttle against mission time, [s, share of full thrust], straight between the points, in place of the vehicle's `maxQThrottle` */
  boostThrottle?: readonly (readonly [number, number])[];
  /** the second stage's throttle against mission time on the climb to its first cut-off, given as `boostThrottle` is */
  upperThrottle?: readonly (readonly [number, number])[];
  /** the first stage's thrust per mass at most, m/s², where its flights hold less than the vehicle's `maxAccel` */
  boostMaxAccel?: number;
  /** the share of its load a first stage that comes back is cut off with, in place of the vehicle's `recoveryReserve` or `returnReserve` */
  recoveryLeft?: number;
  /** the coast before the last stage lights, s, in place of the vehicle's own ignition delay */
  coastS?: number;
  /** the share of its first stage's load the published cut-off leaves unburnt */
  coreLeft?: number;
  /** a single burn all the way into the target's own ellipse, however high: how far past its perigee it ends, deg of true anomaly */
  cutoffAnomalyDeg?: number;
  /** the apogee a single burn into a low ellipse is aimed at, m, in place of the target's: the field takes the orbit's highest point some kilometres off the ellipse of the cut-off's instant */
  apogeeAim?: number;
  /** the launch azimuth, deg, flown as `OrbitSpec.flightAzimuth` is: the one the site's vehicles leave on for such an orbit (src/data/launch-azimuths.ts); `OrbitSpec.flightAzimuth` goes first */
  azimuthDeg?: number;
  /** inclination of a plane nearer the equator than the pad, deg, that the ascent's own stages turn into from `azimuthDeg` on, where it comes closest to the pad (`MissionPlan.plane`): the last stage turns in orbit only what the target's plane is off it */
  planeDeg?: number;
  /** how far east of the plane under the site the flight's node comes out, deg: a flight that leaves on `azimuthDeg` turns into its plane later, so its launch windows open that much earlier */
  nodeShiftDeg?: number;
}

export interface GuidanceParams {
  /** Altitude above the pad at which pitch-over begins, m */
  pitchOverAltitude: number;
  /** Kick angle from vertical, deg */
  kickAngle: number;
  /** Seconds over which the kick angle is applied */
  kickDuration: number;
  /** Altitude at which zero-AoA gravity turn hands over to closed-loop guidance, m */
  gravityTurnEnd: number;
  /**
   * Mission time, s, the gravity turn is flown to whatever the dynamic pressure
   * and altitude, across staging, before closed-loop guidance takes over (C01:
   * the Saturn V, whose tilt programme froze at the S-IC's cut-off and whose
   * iterative guidance took over at T+204.1 s). Absent: the hand-over is at
   * thin air (`AscentGuidance`) or `gravityTurnEnd`, the rule for every other
   * vehicle. A `pitchProgram` hands over at its own last point instead.
   */
  closedLoopStart?: number;
  /**
   * A stored pitch programme, flown open-loop from liftoff instead of the
   * vertical rise, the kick and the gravity turn: [s after liftoff, pitch above
   * the local horizon in the launch azimuth's vertical plane, deg] pairs in time
   * order, linearly interpolated. It is how the R-7 family flies its strap-ons
   * and core ("по заранее рассчитанной программе угла тангажа", Khorolsky 2011;
   * the Soyuz Crew Operations Manual, §8.1.2), with terminal guidance from the
   * programme's last time (`closedLoopStart` is not used). The closed loop's
   * angle-of-attack placard and the six-DOF load relief still bound it. A
   * vehicle's own figure, not a setting: an operator who sets any of the
   * pitch-over fields, or an acceleration limit, flies their own pitch-over
   * instead, with that pitch-over's own hand-over (`programmeOverridden` in
   * src/physics/defaults.ts).
   */
  pitchProgram?: readonly (readonly [number, number])[];
  /** Set by `designAscent`, not a setting of its own. */
  design?: AscentDesign;
  /** Target altitude for the initial (parking) orbit, m */
  parkingAltitude: number;
  /** The planning horizon of the closed loop before the ascent plan, s. Files and callers may still give it; nothing flies it. */
  maxTimeToGo: number;
  /** Maximum pitch-down rate of the flight path during the gravity turn, deg/s (pitch program limit) */
  maxTurnRate: number;
  /** The extra apex, m, that closed loop gave a stage whose successor was weak. Files and callers may still give it; nothing flies it: the plan sees the weak stage itself. */
  loftAltitude: number;
  /** Closed-loop pitch limits, deg */
  pitchMax: number;
  pitchMin: number;
  /** Maximum attitude slew rate, deg/s */
  slewRate: number;
  /** Acceleration limit override, m/s^2 (0 = vehicle default) */
  maxAccel: number;
}

export type FailureMode =
  | 'none'
  | 'engineOut'
  | 'thrustLoss'
  | 'prematureSep'
  | 'fairingStuck'
  | 'rangeSafety'
  /** a commanded launch abort (a crewed Soyuz's escape system; nothing else has one) */
  | 'launchAbort'
  /** a fire on the pad before liftoff (Soyuz T-10-1, 1983) */
  | 'padFire'
  /** a strap-on striking the core as it separates (Soyuz MS-10, 2018) */
  | 'boosterCollision'
  /** a stage separation that half-fails, the next stage lighting still attached (Soyuz 18a, 1975) */
  | 'stagingFailure'
  | 'random';

export interface FailureConfig {
  mode: FailureMode;
  /** Mission time at which the failure is injected, s */
  time: number;
  /** Stage index affected (0-based) */
  stage: number;
}

export interface MissionConfig {
  /** Explicit model selection; absent means the legacy point-mass API. */
  dynamics?: DynamicsConfig;
  vehicleId: string;
  /**
   * S02: a custom vehicle, carried inline: its `id` is `vehicleId`, which no
   * catalogue vehicle has. Absent, `vehicleId` names a catalogue vehicle.
   * Resolve a mission's vehicle with `missionVehicle` (src/data/vehicles.ts),
   * never with `vehicleById(cfg.vehicleId)`.
   */
  vehicleSpec?: VehicleSpec;
  satelliteId: string;
  /**
   * D06 (Phase 4 map §2.6 c, the owner's option B, 2026-09-29): a custom
   * satellite — a designed one — carried inline, as `vehicleSpec` carries a
   * custom vehicle: its `id` is `satelliteId`, which no catalogue satellite
   * has, so its engine, size, drag area, C_D and C_R fly in Launch and go on
   * in the S03 hand-off. Absent, `satelliteId` names a catalogue satellite.
   * Resolve a mission's satellite with `missionSatellite`
   * (src/data/satellites.ts), never with `satelliteById(cfg.satelliteId)`.
   */
  satelliteSpec?: SatelliteSpec;
  siteId: string;
  orbit: OrbitSpec;
  /** Launch epoch (UTC) */
  launchTime: Date;
  guidance: GuidanceParams;
  failure: FailureConfig;
  /** Recover the first stage (reserves propellant) */
  boosterRecovery: boolean;
  /**
   * Where each recovered body is flown back to. Absent, every recovered body
   * lands where it comes down, with no boostback (the original model). Only
   * read when `boosterRecovery` is set.
   */
  recoveryPlan?: RecoveryPlan;
  /** Extra payload mass added by the user, kg */
  payloadMassOverride?: number;
  /**
   * Fly on to the station and dock (roadmap G07): the profile, the Russian
   * port, and whether the Engineer mode may take the final approach by hand.
   * Only read for a spacecraft with its own propulsion to the ISS orbit.
   */
  rendezvous?: { profile: import('./physics/rendezvous/profiles').RendezvousProfileId; port?: import('./physics/rendezvous/ports').PortId };
  /**
   * The site's launch pad the mission is drawn on (`SiteExtra.pads`), when it
   * names one; absent, the site's first. The physics does not read it.
   */
  padId?: string;
  /**
   * `guidance` has already been merged with the vehicle's `guidanceDefaults`.
   * The simulation merges them itself when this is false/absent, so a caller
   * that only knows `DEFAULT_GUIDANCE` still flies each vehicle's own pitch
   * program; set it when a tuner deliberately sweeps parameters that happen to
   * equal the library defaults.
   */
  guidanceResolved?: boolean;
}

/**
 * How one recovered body comes home.
 *
 * - `downrange`: entry and landing burns wherever the stage comes down, with
 *   no target: what `boosterRecovery` flies with no plan at all.
 * - `droneShip`: no boostback; a ship is stationed where the stage is
 *   predicted to come down at separation, and the entry and landing burns
 *   steer onto its deck.
 * - `landingZone`: a boostback burn turns the stage round and flies it back to
 *   a landing zone near the launch site (`src/data/landing-zones.ts`).
 * - `expended`: not recovered; it keeps no propellant back.
 */
export type RecoveryMode = { kind: 'downrange' } | { kind: 'droneShip' } | { kind: 'landingZone'; zoneId: string } | { kind: 'expended' };

export interface RecoveryPlan {
  /** the first stage, or the core of a vehicle with strap-ons; left out, it is expended */
  core?: RecoveryMode;
  /** strap-ons, in the order they separate within their group (Falcon Heavy's two side boosters); one left out is expended */
  boosters?: readonly RecoveryMode[];
}

/** The modes that fly a stage to a target: a ship's deck, a pad, a tower's arms. */
export type TargetedRecovery = Extract<RecoveryMode, { kind: 'droneShip' | 'landingZone' }>;

export interface DynamicsConfig {
  model: 'pointMass' | 'sixDof';
  wind: 'calm' | 'crosswind' | 'shear';
  seed: number;
  /** Six-DOF only: propellant slosh, bending and the notch filter (roadmap P05). Absent: rigid. */
  flex?: FlexConfig;
  /** Six-DOF only: the attitude autopilot's tuning (roadmap E04). Absent: the default autopilot, bit for bit. */
  control?: ControlConfig;
  /** Six-DOF only: inertial navigation with GNSS and a star tracker (roadmap G02). Absent: the flight knows its true state. */
  navigation?: NavigationConfig;
  /** Six-DOF only: failures of the control system and the FDIR that meets them (roadmap G08). Absent: nothing fails, bit for bit. */
  controlFaults?: ControlFaultsConfig;
  /** PEG or IGM for the stages out of the atmosphere (roadmap G01). Absent: the standard ascent guidance, bit for bit. */
  explicitGuidance?: ExplicitGuidanceConfig;
  /** P08: fly one run of a Monte Carlo set on its own, its vehicle and air dispersed (src/physics/dispersed-flight.ts). */
  dispersion?: DispersedFlightConfig;
}

/**
 * The flexible body of a six-DOF flight (src/physics/rigid/flex.ts). Every
 * option is off by default; off, the flight is the rigid one bit for bit.
 */
export interface FlexConfig {
  slosh?: boolean;
  bending?: boolean;
  notch?: boolean;
  /** IMU station, fraction of the current stack from its aft end; absent = the instrument bay */
  imuStation?: number;
  /** notch depth numerator and width denominator damping ratios */
  notchZetaZero?: number;
  notchZetaPole?: number;
  /** notch centre as a multiple of the predicted bending frequency */
  notchFrequencyScale?: number;
  /** with the filter on, the autopilot's rate gain stays below the bending frequency over this ratio */
  bandwidthRatio?: number;
  /** damping ratios of the slosh modes (baffles) and of the bending mode (structure) */
  sloshDamping?: number;
  bendingDamping?: number;
}

// --- E04 ---
/** One channel of the attitude autopilot (src/physics/rigid/control-config.ts); absent fields keep the default. */
export interface ControlChannelConfig {
  /** K_θ, 1/s: the rate commanded per radian of attitude error */
  attitudeGain?: number;
  /** K_ω, 1/s: the angular acceleration commanded per rad/s of rate error */
  rateGain?: number;
  /** the rate limit, deg/s, and the ceiling of the scheduled angular-acceleration limit, deg/s² */
  maxRateDegS?: number;
  maxAccelerationDegS2?: number;
}

/** The attitude autopilot's tuning (roadmap E04): the roll channel, the pitch–yaw pair and the feed-forward. */
export interface ControlConfig {
  roll?: ControlChannelConfig;
  /** Set gains here are flown as set: P05's flexible-vehicle cap applies to the defaults only. */
  pitchYaw?: ControlChannelConfig;
  /** weight of the aerodynamic feed-forward, 0–1 (1: full, the default) */
  feedForward?: number;
}

// --- G02 ---
/** The navigation a six-DOF flight flies on (src/physics/nav/); its presence turns it on. */
export interface NavigationConfig {
  /** the IMU's grade; 'custom' starts from tactical and takes `imu` */
  grade?: 'navigation' | 'tactical' | 'mems' | 'custom';
  /** figures over the grade's (src/physics/nav/sensors.ts `ImuSpec`) */
  imu?: {
    gyroBiasDegH?: number; gyroBiasInstabilityDegH?: number; gyroArwDegRtH?: number; gyroScalePpm?: number;
    accelBiasUg?: number; accelBiasInstabilityUg?: number; accelVrwMsRtH?: number; accelScalePpm?: number; alignmentDeg?: number;
  };
  /** GNSS fixes (default on): noise, m and m/s; rate, Hz; an outage, mission seconds [start, end) */
  gnss?: boolean;
  gnssPositionM?: number;
  gnssVelocityMs?: number;
  gnssRateHz?: number;
  gnssOutage?: [number, number];
  /** star tracker (default on): noise, arcsec; lowest altitude it sees stars from, km */
  starTracker?: boolean;
  starTrackerArcsec?: number;
  starTrackerMinAltitudeKm?: number;
  /** the sensors' random seed; absent, derived from the dynamics seed */
  seed?: number;
}

// --- G08 ---
/** A failure of the control system (src/physics/rigid/faults.ts): actuators, sensors or the flight computer. */
export type ControlFaultKind =
  | 'gimbalStuck' | 'gimbalHardover' | 'gimbalSlow' | 'actuatorPolarity' | 'rcsStuckOn' | 'rcsFailedOff'
  | 'rateInverted' | 'gyroStuck' | 'gyroBias' | 'gyroNoise' | 'imuFailure' | 'accelBias' | 'gnssLoss' | 'starTrackerLoss'
  | 'computerHold' | 'gainSign';
/** One failure: what fails, when, and where. Engines, jets and IMU units count from 1. */
export interface ControlFaultSpec {
  kind: ControlFaultKind;
  /** mission time it appears, s */
  time: number;
  /** not before this stage (0-based, as `FailureConfig.stage`) is the one flying */
  stage?: number;
  /** actuators: the engine of the flying stage, or all of them */
  engine?: number | 'all';
  /** RCS: the jet of the flying stage, or all of them */
  jet?: number | 'all';
  /** sensors: the IMU units it strikes, or all three (a common-mode failure) */
  units?: number[] | 'all';
  /** the axis, in ISO 1151 body axes (roll x, pitch y, yaw z); absent, every axis */
  axis?: 'roll' | 'pitch' | 'yaw';
  /** hard-over: the side of the stop */
  sign?: 1 | -1;
  /**
   * The size, in the kind's unit: gyroBias °/s, gyroNoise °/s (1σ), accelBias mg,
   * gimbalSlow the fraction of the rate left, computerHold s.
   */
  magnitude?: number;
}
/** The failures a flight carries, and whether its FDIR is on. */
export interface ControlFaultsConfig {
  faults: ControlFaultSpec[];
  /** fault detection, isolation and recovery: IMU voting, the gimbal monitor, jet isolation, the backup computer (default off) */
  fdir?: boolean;
  /** the accident preset the list came from, for the panel */
  preset?: string;
  /** the sensors' random seed; absent, derived from the dynamics seed */
  seed?: number;
}

// --- G01 ---
/** Explicit ascent guidance (src/physics/explicit-guidance.ts): which law, and its cycle. */
export interface ExplicitGuidanceConfig {
  /** 'peg': the Shuttle's Powered Explicit Guidance; 'igm': the Saturn V's Iterative Guidance Mode */
  law: 'peg' | 'igm';
  /** guidance cycle, s (default 1) */
  cycleS?: number;
}

// --- P08 ---
/**
 * One dispersed flight (src/physics/dispersed-flight.ts): run `run` of the Monte Carlo set seeded
 * `seed`, drawn exactly as G05 draws it, with the set's dispersions (the default set if absent).
 */
export interface DispersedFlightConfig {
  seed: number;
  /** the run's index in the set, 0-based (the Monte Carlo window shows it 1-based) */
  run: number;
  settings?: import('./physics/dispersion').DispersionSettings;
}
