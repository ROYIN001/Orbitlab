/**
 * Language-free pre-flight checks shared by the setup panel and compute workers.
 * Decisions and message parameters travel together, so localizing a result never
 * repeats the physics or changes the verdict. No dictionary belongs in a worker.
 */
import type { FailureMode, OrbitSpec, SatelliteSpec, VehicleSpec } from '../types';
import { lowestInclinationDeg, type SiteExtra } from '../data/sites';
import { VehicleModel } from '../physics/vehicle';
import {
  inclinationCorridor, maxInclinationFor, canBurnAfterAscent, apsisTolerance, perigeeTolerance, planBurns, turnedPlane,
  ASCENT_MARGIN_REQUIRED, INCLINATION_TOLERANCE, RAAN_TOLERANCE, type MissionPlan,
} from '../physics/mission';
import { visViva, wrapPi } from '../physics/orbital';
import type { InsertionProbe } from '../physics/autotune';
import { SHIP_RETURN_VERIFIED_PAYLOAD } from '../physics/sim/ship-descent';
import { DEG, G0, MU_EARTH, RAD, R_EARTH } from '../physics/constants';
import { sunSyncByDrift } from '../astro/tools/drift';

/** A serializable clause, localized only after computation reaches the UI. */
export interface VerdictMessage {
  key: string;
  params?: Record<string, string | number | VerdictMessage | { number: number; digits: number }>;
  fallback?: string;
}

const message = (key: string, params?: VerdictMessage['params']): VerdictMessage => ({ key, ...(params ? { params } : {}) });
const num = (number: number, digits = 0): { number: number; digits: number } => ({ number, digits });
const siteName = (site: SiteExtra): VerdictMessage => ({ key: `site.${site.id}.name`, fallback: site.name });

/** Which rated payload figure a target orbit should be measured against. */
export type OrbitClass = 'leo' | 'sso' | 'gto';

/**
 * What decided a verdict: the branch of `assessMission` it came from, so that
 * the Explore level can offer the change that answers it (a lighter payload,
 * another site, the next window) without parsing the sentence.
 */
export type VerdictCause = 'noRating' | 'noSunSync' | 'overCapacity' | 'corridor' | 'beyondCapability' | 'noRestart' | 'burnBudget'
  | 'noInsertion' | 'inclination' | 'siteChanged' | 'margin' | 'ready';

export interface VerdictAssessment {
  level: 'ok' | 'warn' | 'fail';
  messages: VerdictMessage[];
  cause: VerdictCause;
  /** the launch time misses the target plane by more than the tolerance */
  offWindow: boolean;
  /** the standard ascent was flown and misses the orbit, on a mission that may still get its own (`VerdictInput.designable`) */
  standardMisses?: boolean;
}

/** Which payload rating this target should be judged against. */
export function orbitClassOf(orbit: OrbitSpec): OrbitClass {
  if (orbit.apogee >= 30000e3) return 'gto';
  if (orbit.raanMode === 'ltan' || orbit.inclination === 'sso') return 'sso';
  if (typeof orbit.inclination === 'number' && orbit.inclination >= 95) return 'sso';
  return 'leo';
}

/**
 * The vehicle's rated payload for an orbit class, and the class the figure
 * actually belongs to. A vehicle with no published SSO figure is judged on its
 * LEO rating, and says so, rather than being failed for missing data.
 */
export function ratedPayload(spec: VehicleSpec, cls: OrbitClass): { cap: number; cls: OrbitClass } {
  if (cls === 'gto') return { cap: spec.payloadGTO, cls: 'gto' };
  if (cls === 'sso') return spec.payloadSSO ? { cap: spec.payloadSSO, cls: 'sso' } : { cap: spec.payloadLEO, cls: 'leo' };
  return { cap: spec.payloadLEO, cls: 'leo' };
}

/**
 * The height of the highest circular Sun-synchronous orbit, m (about 5,980 km), by the same rates as the target's
 * inclination (`resolveInclination`): above it even an orbit at 180° turns more slowly than the Sun's mean motion.
 */
export function sunSyncCeiling(): number {
  let lo = R_EARTH + 1000e3, hi = R_EARTH + 20000e3;
  while (hi - lo > 100) {
    const a = (lo + hi) / 2;
    if (sunSyncByDrift(a) === null) hi = a;
    else lo = a;
  }
  return lo - R_EARTH;
}

/** A Sun-synchronous target too high for one to exist; `resolveInclination` then gives 180°, the nearest there is. */
function beyondSunSync(orbit: OrbitSpec): boolean {
  if (orbit.inclination !== 'sso') return false;
  const a = R_EARTH + (orbit.perigee + orbit.apogee) / 2, e = Math.abs(orbit.apogee - orbit.perigee) / (2 * a);
  return Number.isFinite(e) && sunSyncByDrift(a, e) === null;
}

/**
 * What the mission plan says about this stack's ability to DELIVER the orbit,
 * as opposed to its ability to lift the mass (release review 2, major #3).
 *
 * Every number here is the planner's own, evaluated with the planner's own
 * thresholds, so the verdict and the flight cannot drift apart:
 *
 * - `ascentShortfall` is `MissionPlan.ascentMargin` against
 *   `ASCENT_MARGIN_REQUIRED` — the ideal Δv of the stages that have to fly the
 *   ascent, minus what the mission's own orbit costs them. It is the same test
 *   `tests/fleet-defaults.test.ts` files a row under `BEYOND_CAPABILITY` with.
 * - `stranded` is the `ARCHITECTURE` case: nothing in the stack can light an
 *   engine after cut-off (`canBurnAfterAscent`), so the orbit the ascent cuts
 *   off in is final — and the plan's own insertion orbit is not the mission's,
 *   judged by the acceptance bands the simulation itself uses. Long March 2D
 *   from Jiuquan to a 600 km sun-synchronous orbit is exactly this: two
 *   hypergolic stages, no restart, an inert payload, and a direct insertion
 *   that closes at 200 km.
 * - `burnShortfall` is a BOUND, not an estimate: whatever is left when the
 *   ascent cuts off, the stage that has to fly the post-ascent burns can never
 *   deliver more than its own ideal Δv (plus the spacecraft's), and the plan
 *   asks it for `dvEstimateBurns`. The fairing is gone by then, so it is not
 *   carried.
 *
 * Deliberately still not a headless flight (see `assessMission`): what this
 * cannot see is the ascent LOSSES, which is why a row like `pslvxl/gto/50` —
 * short of nothing on paper and out of propellant in the air — is invisible
 * here and is recorded as such in tests/panel-verdict.test.ts.
 */
export interface Capability {
  /**
   * m/s the ascent stages are short of this orbit, 0 when they are not short.
   * Measured against the line the planner itself draws — the orbit's cost PLUS
   * `ASCENT_MARGIN_REQUIRED` — so a stack that clears the cost with no margin
   * to spare still reports the margin it is missing.
   */
  ascentShortfall: number;
  /** nothing in the stack can light an engine after the ascent cuts off */
  singleShot: boolean;
  /** …and the orbit it cuts off in is not the mission's */
  stranded: boolean;
  /** m/s the post-ascent burns exceed what can possibly fly them, 0 when they do not */
  burnShortfall: number;
  /** the most there can be for the burns after the ascent, m/s: the last stage full, where it can light again, and the spacecraft's own engine */
  afterAscent: number;
  /** the launcher's last stage can light again after the ascent, so that what a probe has left counts for the burns */
  relights: boolean;
  /** what the spacecraft's own engine adds to it, m/s */
  spacecraftDv: number;
}

export function missionCapability(
  spec: VehicleSpec, satellite: SatelliteSpec, payloadMass: number, plan: MissionPlan,
): Capability {
  const singleShot = !canBurnAfterAscent(spec, satellite, plan.weakFinalStage);
  const onTarget = Math.abs(plan.insertionApoapsis - plan.target.apogee) <= apsisTolerance(plan.target.apogee)
    && Math.abs(plan.insertionAltitude - plan.target.perigee) <= perigeeTolerance(plan.target);
  const last = spec.stages[spec.stages.length - 1];
  // The kick stage never flies the ascent, and a restartable last stage can
  // light again; anything else has nothing left to give the burns but the
  // spacecraft's own engine.
  const relights = plan.weakFinalStage || last.restartable === true;
  const spacecraftDv = new VehicleModel(spec, payloadMass, false, satellite).spacecraftDeltaV();
  const afterAscent = (relights ? new VehicleModel({ ...spec, stages: [last], fairing: null }, payloadMass).deltaVRemaining() : 0) + spacecraftDv;
  return {
    ascentShortfall: Math.max(0, ASCENT_MARGIN_REQUIRED - plan.ascentMargin),
    singleShot,
    stranded: singleShot && !onTarget,
    burnShortfall: Math.max(0, plan.dvEstimateBurns - afterAscent),
    afterAscent,
    relights,
    spacecraftDv,
  };
}

/** Everything the verdict is derived from. Pure data, so it can be tested without a DOM. */
export interface VerdictInput {
  spec: VehicleSpec;
  site: SiteExtra;
  orbit: OrbitSpec;
  /** what is being flown, for its own propulsion and its rated mass */
  satellite: SatelliteSpec;
  payloadMass: number;
  /** resolved target inclination, deg */
  inclinationDeg: number;
  /**
   * The mission plan for this configuration, or null when the planner rejected
   * it. Everything the verdict says about DELIVERING the orbit — the corridor,
   * the ascent margin, the insertion orbit, the burn budget — comes from here,
   * so the verdict cannot promise something the planner does not.
   */
  plan: MissionPlan | null;
  failureMode: FailureMode;
  /** the vehicle forced a different site and the change has not been reported yet */
  siteReassigned: boolean;
  /**
   * A headless flight of the ascent and the insertion, when one was run.
   *
   * The verdict is still a static budget everywhere else, and deliberately so.
   * This is the single question the budget provably cannot answer — *does the
   * stack get into orbit at all?* — because for a stack that carries a kick
   * stage the answer turns on the ascent LOSSES, which is the one term only a
   * flight measures (`probeInsertion` carries the measurement that rules out
   * the static alternatives). Left null the verdict behaves exactly as it did.
   *
   * `SetupPanel` runs it only when the static budget already says the mission
   * is marginal — the ascent stages short of the orbit or with little to spare
   * for the burns after it, or the payload near the rating — or cannot say it
   * (`marginalMission`): a slow or throttled end of the ascent, or an insertion
   * with no burn after it. Any other configuration still costs nothing.
   */
  insertion?: InsertionProbe | null;
  /** The mission may still get an ascent designed for it (S20-LV): a standard one that falls short is then no limit of the vehicle. */
  designable?: boolean;
}

/**
 * The least Δv, m/s, from the orbit the probe ended on to one the simulation
 * takes for the target's (its bands of height): two impulses, in the plane it
 * is in and with the apsides in line. A flight spends more.
 */
export function orbitGap(probe: InsertionProbe, target: MissionPlan['target']): number {
  const near = (h: number, want: number, band: number): number => R_EARTH + Math.min(Math.max(h, want - band), want + band);
  const speed = (at: number, opposite: number): number => visViva(at, (at + opposite) / 2);
  const rp = R_EARTH + probe.bestPerigee, ra = R_EARTH + probe.apoapsis;
  const wp = near(probe.bestPerigee, target.perigee, perigeeTolerance(target)), wa = near(probe.apoapsis, target.apogee, apsisTolerance(target.apogee));
  const fromApogee = Math.abs(speed(ra, wp) - speed(ra, rp)) + Math.abs(speed(wp, wa) - speed(wp, ra));
  const fromPerigee = Math.abs(speed(rp, wa) - speed(rp, ra)) + Math.abs(speed(wa, wp) - speed(wa, rp));
  return Math.min(fromApogee, fromPerigee);
}

/**
 * What a flight spends over `orbitGap`, at most, where little is left, m/s: its
 * burns take time, and it makes more of them. Measured on 1,269 flights of 16
 * rockets that had the least way in them: up to 25 m/s on 907, up to 94 on 350,
 * where a kick stage goes far, and up to 247 on three with 3 km/s to spare. The
 * nine that missed had 13 m/s or less over it.
 */
const FLOWN_LOSS = 100;

/**
 * How much of a revolution a payload that flies the whole way after a single
 * burn of its rocket may burn before the verdict says that it can miss: such a
 * burn is flown in passes, and the plane and the perigee move between them.
 * Flown on Angara-A5 without its upper stage with the catalogue's satellites,
 * 186 missions to 310 to 17,000 km: of 66 under this share 65 arrive, of 86
 * between it and a whole revolution 68, of 34 above 11.
 *
 * No share helps where the rocket's last stage runs dry on the way and the
 * payload finishes: of 261 such missions, on twelve rockets and to every preset
 * but the geostationary one, 171 arrive, long burns and short.
 */
const LONG_BURN = 0.2;

/**
 * How short, m/s, what the standard ascent leaves for a plane change may be for the verdict to wait for an ascent of the
 * mission's own (`VerdictInput.designable`). Searched for on 14 missions of five rockets: the three that were 3 to 21 m/s short arrive on
 * the ascent found, and the eleven short by 187 and more miss on it too.
 */
const DESIGN_MAKES_UP = 100;

/**
 * Pre-flight feasibility verdict (audit B12), from data and the mission plan.
 *
 * Ordering is by how badly the mission is broken: a Sun-synchronous orbit
 * where there is none, no rating, over-capacity, a
 * target outside the site's range-safety corridor and a stack that cannot
 * deliver the orbit are failures; an unreachable inclination costs a plane
 * change; the site reassignment is news about what the user just did; and the
 * rest are margins and caveats on a mission that will fly.
 *
 * **An armed failure is reported whatever else is true.** It used to be the
 * last branch of the chain, so the shipped default mission — permanently tight
 * at 7 150 of 7 430 kg — never mentioned it: arming "Range-safety destruct"
 * left the note reading "Tight margin…" and the flight then ended with
 * `evt.ftsCommanded` at T+70 s (release review 2, minor #4). An armed
 * loss-of-vehicle is more important news than a 96 % margin, so it is written
 * FIRST and the rest of the verdict follows it, rather than being ordered
 * against it.
 *
 * `siteReassigned` is deliberately a **one-shot** input, cleared by the panel
 * as soon as it has been shown. Left sticky it masked every later verdict:
 * once the user picked a vehicle that does not fly from the selected site, the
 * note stayed on "this vehicle does not fly from the previous site" for the
 * rest of the session and never reported a tight margin, an over-capacity
 * payload or an armed failure again.
 *
 * Deliberately not a headless flight, with one exception: a full mission costs
 * tens of milliseconds per keystroke, and `runAscent` stops at the parking
 * orbit, so it reports success for missions that later run out of propellant
 * and failure for missions whose coast outlives its 2400 s horizon. The
 * exception is `VerdictInput.insertion`, which asks only whether the stack
 * reaches an orbit at all — the question stopping at the parking orbit
 * answers — and is supplied by the caller rather than run here.
 */
export function assessMission(i: VerdictInput): VerdictAssessment {
  const cls = orbitClassOf(i.orbit);
  const { cap, cls: capCls } = ratedPayload(i.spec, cls);
  const className = message(`orbit.class.${capCls}`);
  // Written first and carried into whatever the rest of the verdict turns out
  // to be, so no branch below can return without it.
  const armed = i.failureMode !== 'none' ? message('setup.verdict.failureArmed', { mode: message(`setup.fail.${i.failureMode}`) }) : null;
  const planeError = i.plan && i.plan.target.raan !== null
    ? Math.abs(wrapPi(i.plan.raanExpected - i.plan.target.raan)) : 0;
  const planeWarning = planeError > RAAN_TOLERANCE
    ? message('setup.verdict.offWindow', { error: (planeError * RAD).toFixed(1) }) : null;
  const say = (level: VerdictAssessment['level'], cause: VerdictCause, ...clauses: (VerdictMessage | null)[]): VerdictAssessment =>
    ({ level: planeWarning && level === 'ok' ? 'warn' : level, cause, offWindow: planeWarning !== null,
      messages: [armed, planeWarning, ...clauses].filter((s): s is VerdictMessage => s !== null) });

  // First of all: no vehicle, payload or site answers an orbit that does not exist.
  // Nor has it a plane to miss, so the launch window is not spoken of.
  if (beyondSunSync(i.orbit)) {
    const none = message('setup.verdict.noSunSync', {
      pe: num(Math.round(i.orbit.perigee / 1000)), ap: num(Math.round(i.orbit.apogee / 1000)),
      max: num(Math.floor(sunSyncCeiling() / 10e3) * 10),
    });
    return { level: 'fail', cause: 'noSunSync', offWindow: false, messages: armed ? [armed, none] : [none] };
  }
  if (cap <= 0) {
    return say('fail', 'noRating', message('setup.verdict.noRating', { vehicle: i.spec.name, class: message(`orbit.class.${cls}`) }));
  }
  if (i.payloadMass > cap) {
    return say('fail', 'overCapacity', message('setup.verdict.overCapacity', { mass: num(i.payloadMass), cap: num(cap), class: className, vehicle: i.spec.name }));
  }
  // Range safety before performance: a heading the site may not fly is not a
  // margin the operator can trade, and no amount of Δv buys it.
  const corridor = inclinationCorridor(i.site, i.inclinationDeg * DEG);
  if (corridor === 'aboveCorridor') {
    // The upper bound quoted is the one the check used — the reach of the
    // site's azimuth window — not the declared `maxInclination`, which is the
    // same figure rounded and could print a different last digit.
    return say('fail', 'corridor', message('setup.verdict.corridor', {
      inc: i.inclinationDeg.toFixed(1), site: siteName(i.site),
      min: lowestInclinationDeg(i.site).toFixed(1), max: (maxInclinationFor(i.site) * RAD).toFixed(1),
    }));
  }
  const capability = i.plan ? missionCapability(i.spec, i.satellite, i.payloadMass, i.plan) : null;
  // The ascent that Launch would look for may turn toward such a plane on the way up (`turnedPlane`), which leaves the last stage less to do than after the standard one: `eased`, m/s.
  const planeDeg = i.plan && i.designable ? turnedPlane(i.spec, i.site, i.orbit, i.plan) : undefined;
  const eased = i.plan && planeDeg !== undefined
    ? i.plan.dvEstimateBurns - planBurns(i.plan.target, planeDeg * DEG, i.plan.insertionAltitude, i.plan.insertionApoapsis).reduce((sum, b) => sum + b.dvEstimate, 0) : 0;
  const turn = message(planeDeg !== undefined || i.plan?.plane ? 'setup.verdict.inclinationTurned' : 'setup.verdict.inclination',
    { inc: i.inclinationDeg.toFixed(1), site: siteName(i.site), min: lowestInclinationDeg(i.site).toFixed(1) });
  const standardBeside = (): VerdictAssessment => ({ ...say('warn', 'inclination', message('setup.verdict.standardBeside', { vehicle: i.spec.name }), turn), standardMisses: true });
  // What the check flight leaves the rocket for the burns. It stops at the cut-off, and what a stage under the kick stage still holds
  // there goes with that stage: Ariane 5G with the crew ship of 7,150 kg to 7,000 km had 2,672 m/s then and 2,183 once its core had
  // gone, for burns of 2,256, and was called ready.
  const stageDv = capability?.relights && i.insertion ? Math.min(i.insertion.dvLeft, capability.afterAscent - capability.spacecraftDv) : 0;
  // These three are sums on paper, and a probe that ended on the mission's own
  // orbit has shown that the stack gets there: `ASCENT_MARGIN_REQUIRED` is a
  // reserve, and it did without part of it (a caution then, below); the plan
  // asks for 0.2° of plane that the bands allow (Soyuz-2.1a at Vostochny's lowest
  // inclination, which lies under the pad's own latitude); and Vostok-1 was
  // aimed at a lower apogee than the one it is judged on.
  if (capability && i.plan && !i.insertion?.onTarget) {
    // Nothing can burn after cut-off, so the ascent has to BE the mission: the
    // two ways that fails are not having the Δv for the orbit and not being
    // able to arrive on it (direct insertion closes at DIRECT_INSERTION_CEILING).
    if (capability.singleShot && capability.ascentShortfall > 0) {
      return say('fail', 'beyondCapability', message('setup.verdict.beyondCapability', { dv: num(Math.round(capability.ascentShortfall)), vehicle: i.spec.name }));
    }
    if (capability.stranded) {
      return say('fail', 'noRestart', message('setup.verdict.noRestart', {
        alt: num(Math.round(i.plan.insertionAltitude / 1000)), ap: num(Math.round(i.plan.insertionApoapsis / 1000)),
        pe: num(Math.round(i.plan.target.perigee / 1000)), target: num(Math.round(i.plan.target.apogee / 1000)),
      }));
    }
    if (capability.burnShortfall > 0) {
      if (capability.burnShortfall <= eased) return standardBeside();
      return say('fail', 'burnBudget', message('setup.verdict.burnBudget', {
        dv: num(Math.round(i.plan.dvEstimateBurns - eased)), have: num(Math.round(i.plan.dvEstimateBurns - capability.burnShortfall)),
      }));
    }
  }
  // Last of the capability failures, because it is the least specific: the
  // three above name what is missing, this one only reports that the flight was
  // made and the stack did not get into orbit. It is also the only one that can
  // see an ascent-loss shortfall, which is why the note it replaces was wrong —
  // "the upper stage has to make up the difference" is true of Proton-M/Briz-M
  // right up to the payload at which the upper stage cannot, and a 19.6 kN
  // Briz-M stops being able to between 8 t and 8.1 t (to the ISS plane).
  if (i.insertion && !i.insertion.reachesOrbit) {
    if (i.designable) return say('warn', 'noInsertion', message('setup.verdict.standardShort', { vehicle: i.spec.name }));
    return say('fail', 'noInsertion', message('setup.verdict.noInsertion', { vehicle: i.spec.name }));
  }
  const reachable = i.plan ? i.plan.inclinationReachable : corridor === 'ok';
  if (!reachable) {
    // The plane is turned on the way, which `orbitGap` leaves out; the plan's burns have it. What the check flight has left for
    // them is less than the stage's whole Δv when it finished the ascent (Proton-M with 3.4 t to geostationary orbit). Where
    // Launch looks for the mission's own ascent a little too little is the standard one's (H-IIA with 9.35 t to 28 degrees).
    const short = capability?.relights && i.plan && i.insertion ? i.plan.dvEstimateBurns - stageDv - capability.spacecraftDv : 0;
    if (short > 0 && capability && i.plan && i.insertion) {
      if (i.designable && short <= DESIGN_MAKES_UP + eased) return standardBeside();
      return say('fail', 'burnBudget', message('setup.verdict.burnBudget', {
        dv: num(Math.round(i.plan.dvEstimateBurns)), have: num(Math.floor(stageDv + capability.spacecraftDv)),
      }), turn);
    }
    return say('warn', 'inclination', turn);
  }
  if (i.siteReassigned) {
    return say('warn', 'siteChanged', message('setup.verdict.siteChanged', { site: siteName(i.site) }));
  }
  const notes: VerdictMessage[] = [];
  /** Whether the payload's own engine burns for a good part of a revolution to make `dv` up from a `pe` × `ap` orbit (`LONG_BURN`). */
  const ownBurnIsLong = (dv: number, pe: number, ap: number): boolean => i.satellite.propulsion !== undefined
    && dv * i.payloadMass / i.satellite.propulsion.thrust > LONG_BURN * 2 * Math.PI * Math.sqrt((R_EARTH + (pe + ap) / 2) ** 3 / MU_EARTH);
  // Flown into an orbit that is not the mission's yet: with too little Δv for the
  // way there, with no burn to come, or with a payload whose own engine has to
  // finish. Where Launch looks for the mission's own ascent it is only the
  // standard one that falls short.
  let standardMisses = false;
  if (capability && i.plan && i.insertion && !i.insertion.onTarget) {
    const left = stageDv + capability.spacecraftDv;
    const need = orbitGap(i.insertion, i.plan.target), enough = need > 0 ? need + FLOWN_LOSS : 0;
    const short = !capability.singleShot && left < (i.satellite.propulsion ? need : enough), beside = capability.singleShot || i.insertion.onTarget === false;
    if (short || beside) {
      standardMisses = i.designable === true && (beside || left < need);
      notes.push(standardMisses ? message('setup.verdict.standardBeside', { vehicle: i.spec.name })
        : short ? message('setup.verdict.burnsShort', { left: num(Math.floor(left)), need: num(Math.ceil(need)) }) : message('setup.verdict.insertedOff'));
    } else if (stageDv < enough && i.satellite.propulsion) {
      if (capability.relights || left < enough || ownBurnIsLong(need, i.insertion.bestPerigee, i.insertion.apoapsis)) notes.push(message('setup.verdict.ownEngine'));
    }
  } else if (capability && i.plan && !i.insertion && !capability.relights && i.plan.burns.length > 0
    && (capability.spacecraftDv < i.plan.dvEstimateBurns + FLOWN_LOSS || ownBurnIsLong(i.plan.dvEstimateBurns, i.plan.insertionAltitude, i.plan.insertionApoapsis))) {
    // Not flown, and it need not be for this: the rocket cannot burn again, so the whole way that the plan leaves is the payload's own.
    notes.push(message('setup.verdict.ownEngine'));
  }
  // Short on paper, but something above the ascent can make it up — which is
  // how Proton-M flies its missions in this model, and Angara-A5 its heavier
  // ones, the stages under the Briz-M being short of a direct ascent and the
  // Briz-M finishing the job. Reported rather than hidden, and not a failure;
  // what the check flight says above goes before it.
  // A stack that burns once and was flown to the orbit made it up itself, out
  // of the reserve; what it has left is said, if that is less than the reserve.
  // So it is where the sum had the reserve and the flight comes to the orbit all but dry: the check is flown as a point mass, and the
  // same mission in six degrees of freedom spends up to some 70 m/s more (Soyuz-2.1b with 6.5 t to 300 km at 82.7° has 1 m/s left in
  // the one and ends on 270 × 300 km in the other).
  // A kick stage under `SINKING_KICK_STAGE` that had to finish the ascent in the check flight is short of it too, whatever the sum.
  if (capability && notes.length === 0) {
    const arrived = i.insertion?.onTarget && !i.orbit.suborbital ? i.insertion : null;
    const sinks = i.plan?.weakFinalStage && i.insertion && lastStageLightsUnder(SINKING_KICK_STAGE, i.spec, i.payloadMass);
    const finishedBy = sinks ? capability.afterAscent - capability.spacecraftDv - i.insertion!.dvLeft : 0;
    if (capability.ascentShortfall > 0 && (capability.relights || !arrived)) {
      notes.push(message(capability.relights ? 'setup.verdict.ascentShort' : 'setup.verdict.ascentShortOwn', { dv: num(Math.round(capability.ascentShortfall)) }));
    } else if (finishedBy > FLOWN_LOSS) {
      notes.push(message('setup.verdict.ascentShort', { dv: num(Math.round(finishedBy)) }));
    } else if (arrived && ((capability.ascentShortfall > 0 && arrived.dvLeft < ASCENT_MARGIN_REQUIRED) || arrived.dvLeft + capability.spacecraftDv < FLOWN_LOSS)) {
      notes.push(message('setup.verdict.thinReserve', { left: num(Math.round(arrived.dvLeft)) }));
    } else if (arrived && capability.relights && arrived.dvLeft < FLOWN_LOSS) {
      // dry too, under a payload with an engine of its own to make the rest up (a rocket that burns once has let it go by then: its figure is 0)
      notes.push(message('setup.verdict.ownEngine'));
    }
  }
  // At or above 90 % of the rating. Inclusive: the fleet matrix's own 90 % rows
  // land exactly on this line, and several of them are `BEYOND_CAPABILITY`.
  if (i.payloadMass >= cap * 0.9) {
    notes.push(message('setup.verdict.tight', { mass: num(i.payloadMass), cap: num(cap), class: className }));
  }
  // A suborbital ship brings its payload home with it, and it has only been
  // flown home with so much (`SHIP_RETURN_VERIFIED_PAYLOAD`).
  if (i.orbit.suborbital && i.payloadMass > SHIP_RETURN_VERIFIED_PAYLOAD) {
    notes.push(message('setup.verdict.suborbitalHeavy', { mass: num(i.payloadMass), max: num(SHIP_RETURN_VERIFIED_PAYLOAD) }));
  }
  // A dogleg is how the site flies this plane, not a problem with the mission:
  // said, but it does not turn a ready verdict into a warning.
  const dogleg = i.plan && i.plan.doglegDeg > 0
    ? message('setup.verdict.dogleg', { site: siteName(i.site), deg: i.plan.doglegDeg.toFixed(1) }) : null;
  if (armed !== null || notes.length > 0) {
    return { ...say('warn', notes.length > 0 ? 'margin' : 'ready', ...notes, dogleg), ...(standardMisses ? { standardMisses } : {}) };
  }
  return say('ok', 'ready', message('setup.verdict.readyMargin', { mass: num(i.payloadMass), cap: num(cap), class: className }), dogleg);
}

/**
 * Whether the orbit that the ascent is cut off in is the one the mission is judged on: the plan has no burn after it, as for a
 * circle of up to 300 km, or only a turn of the plane inside the band it is judged on, after a rocket that cannot burn again.
 *
 * The cut-off is made on the ellipse of its instant and the mission is judged on the lowest and highest height of the next
 * revolution, which the Earth's oblateness puts up to 23 km from it. A stage that can light again makes that up in the flight
 * (`Simulation.finishAscent`), and the check flight follows it; a stack that burns once does not, unless the payload has an engine of
 * its own to do it with, and closes too low or runs dry (Long March 2D, the first R-7s: 137 of 1,796 circles of 160 to 300 km that
 * the sum called ready, under a payload without one).
 */
function endsAtCutoff(plan: MissionPlan, capability: Capability): boolean {
  const { target, burns, insertionAltitude, insertionApoapsis, ascentInclination } = plan;
  if (target.suborbital) return false;
  return burns.length === 0 || (!capability.relights && Math.abs(target.inclination - ascentInclination) <= INCLINATION_TOLERANCE
    && Math.abs(insertionApoapsis - target.apogee) <= apsisTolerance(target.apogee) && Math.abs(insertionAltitude - target.perigee) <= perigeeTolerance(target));
}

/**
 * How much more than the sum allows an ascent may cost, m/s: the sum takes 1,750 m/s of losses for every rocket
 * (`ASCENT_LOSS_ALLOWANCE`). Chosen over the largest found in flights of every vehicle that lights a strong last stage again, from
 * each of its pads over the whole of its corridor, with up to 85 % of its rating to circles of 305 km and more: 962 for Ariane 64
 * and 906 for H-IIA to 305 km at 94.9°, 700 for the Saturn V of AS-506 and 470 for the other, and 127 or less for the rest but the
 * one below (Soyuz-2.1b's 618 apart, whose ascent is always flown: `marginalMission`).
 */
const ASCENT_LOSS_SPREAD = 1100;

/**
 * The same for a last stage that lights under `SLOW_LAST_STAGE` g with the payload on it. It is for Vulcan, whose second stage has
 * 5.7 km/s to give at 0.29 g and sinks under a heavy payload before it is fast enough to hold its height: 1,685 where it still arrives,
 * and with 85 % of its rating to 90 to 95° it runs dry where the sum left it 2,140 (`CHECK_FLIGHT_SHARE`). Atlas V and PSLV-XL light as slowly, but higher and
 * faster, and lose under 100 more than the sum; they are checked for nothing.
 */
const SLOW_STAGE_LOSS_SPREAD = 2300;
const SLOW_LAST_STAGE = 0.32;

/**
 * The thrust, in g, under which a kick stage that has more than `FLOWN_LOSS` of the ascent to fly sinks back where the stages under it
 * bring it less far than in the check flight, which is a point mass. It was set on Electron's as it flew with 150 kg of propellant, at
 * 0.03 to 0.06 g: of eight such missions in six degrees of freedom seven fell back or ended off their orbit. With the 20 kg that its
 * webcasts show there is less of the ascent that it can finish, and the nine of 1,500 drawn that this cautions arrive in both models;
 * the words hold for them still, that the last stage has to make the difference up. Vega-C's is under it from 2.3 t, and one mission in 224 drawn
 * was cautioned that arrives. Briz-M is above it, from 0.068 g, in every mission called ready; it has up to 0.5 km/s of the ascent to
 * fly there, and arrives in every one flown (docs/VALIDATION.md, §10).
 */
const SINKING_KICK_STAGE = 0.065;

/** Whether the last stage lights under `g` with the payload on it. */
function lastStageLightsUnder(g: number, spec: VehicleSpec, payloadMass: number): boolean {
  const last = spec.stages[spec.stages.length - 1];
  return last.engine.count * last.engine.thrustVac < g * G0 * (last.dryMass + last.propellantMass + payloadMass);
}

/**
 * Whether the ascent's stages have so little to spare for the burns that follow that a flight with more losses than the sum's would
 * run dry. `ascentMargin` is measured against the mission's own orbit, whose speed is less the higher it is, and not against the low
 * ellipse the ascent is cut off in; so 10.4 t to the GPS orbit on Atlas V were "ready" with 1.9 km/s for burns of 3.0. What the
 * payload's own engine could add is not counted, because the verdict has to say when it is needed. A kick stage has a sum of its own
 * for the burns, which needs no flight where it refuses the mission (`burnShortfall`); where a full one cannot make them without the
 * payload's engine the flight says so (Vega-C with the 1.8 t weather satellite to 2,402 × 11,171 km was ready, and ends at 2,401 ×
 * 10,989). The stages under it have the ascent alone to fly, and the same losses to fear (Electron, as it
 * flew until its webcasts were read, was ready with a crew ship of 209 kg to 337 km at 48.5°, 162 m/s to spare, and fell back).
 */
function thinAfterAscent(spec: VehicleSpec, payloadMass: number, plan: MissionPlan, capability: Capability): boolean {
  if (plan.target.suborbital || !plan.inclinationReachable || capability.stranded || capability.burnShortfall > 0) return false;
  const speed = (pe: number, ap: number): number => visViva(R_EARTH + pe, R_EARTH + (pe + ap) / 2);
  const kept = plan.ascentMargin + speed(plan.target.perigee, plan.target.apogee) - speed(plan.insertionAltitude, plan.insertionApoapsis);
  if (plan.weakFinalStage) return kept < ASCENT_LOSS_SPREAD || capability.afterAscent - capability.spacecraftDv < plan.dvEstimateBurns + FLOWN_LOSS;
  return kept < (capability.relights ? plan.dvEstimateBurns : 0)
    + (lastStageLightsUnder(SLOW_LAST_STAGE, spec, payloadMass) ? SLOW_STAGE_LOSS_SPREAD : ASCENT_LOSS_SPREAD);
}

/**
 * The share of the rating from which a mission is flown to its insertion before the verdict, whatever the sum: the allowances above
 * are measured up to it, and losses grow with the payload (Vulcan runs dry with 87 % of its sun-synchronous rating to 112.3°, though
 * the sum leaves it 2.3 km/s, and arrives with 86).
 */
const CHECK_FLIGHT_SHARE = 0.85;

/**
 * Whether the static budget already calls a mission marginal — the ascent
 * stages short of the orbit or with little to spare for the burns after it
 * (`thinAfterAscent`), or the payload near the rating (`CHECK_FLIGHT_SHARE`) —
 * which is when the verdict flies the insertion probe (see
 * `SetupPanel.refreshInsertionProbe`).
 *
 * A first stage whose core is held back beside its strap-ons is always flown:
 * Falcon Heavy, whose boosters may come home, and Angara-A5. Their upper stage
 * takes over lower and slower than the loss allowance (`ASCENT_LOSS_ALLOWANCE`)
 * was measured for, so a margin says little: with its boosters coming home
 * Falcon Heavy runs dry with 26 t to the station at +830 m/s and is lost with
 * 28 t at +641, where 28 t to 500 km arrive at +805. The probe takes one to
 * three times what it takes for the app's default mission.
 *
 * So is a vehicle whose upper stage is loaded for the mission (`VehicleSpec.lowOrbitLoad`). Soyuz-2.1b's Fregat makes up the end of
 * the ascent at 0.15 to 0.5 g, for up to seven minutes, and runs dry with 7.1 t to 500 km at +800 m/s, with 6.2 t to 800 km over the
 * poles at +960 and, full, with 5.4 t to 2 001 km. And so is a kick stage that has the end of the ascent to fly before its own burns
 * (`MissionPlan.ascentMakeUp`): Proton-M falls back with 8.5 t to 3 000 km, 37 % of its rating, which the sum called ready.
 *
 * And so is an insertion with nothing to follow it (`endsAtCutoff`), whatever the margin: its height is all there is, and the plan
 * takes it to be the one it aims at.
 */
export function marginalMission(spec: VehicleSpec, satellite: SatelliteSpec, payloadMass: number, plan: MissionPlan, orbit: OrbitSpec): boolean {
  const capability = missionCapability(spec, satellite, payloadMass, plan);
  const { cap } = ratedPayload(spec, orbitClassOf(orbit));
  const slowEnd = spec.lowOrbitLoad !== undefined || (plan.weakFinalStage && plan.ascentMakeUp > 0);
  // with no rating for the orbit it is refused, whatever a flight would show
  return capability.ascentShortfall > 0 || (cap > 0 && (payloadMass >= cap * CHECK_FLIGHT_SHARE || endsAtCutoff(plan, capability) || thinAfterAscent(spec, payloadMass, plan, capability)))
    || spec.stages[0].throttleWithBoosters !== undefined || slowEnd;
}
