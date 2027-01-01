/**
 * The Launch section's verdict on a designed satellite's mission, said before
 * "Fly it" is pressed (roadmap D06, docs/ROADMAP-PART2-3.md; the stage-3a
 * integration review's first doubt): a designed NAPA-2 on the Launch
 * section's default Soyuz-2.1a opened a mission the Launch section then
 * called "Not flyable as set" — with no restartable upper stage the
 * 200 × 540 km insertion is final — and nothing said so before the click.
 *
 * `designVerdict` is the setup panel's verdict (`SetupPanel.feasibility`,
 * src/ui/panel.ts) on the very mission "Fly it" hands over
 * (`designMission`, src/design/satellite-launch.ts), made the way the panel
 * makes it, so it has the same words and states:
 * - the configuration is the panel's `getConfig()` of that state
 *   (`missionConfigFromState`, which restates it for code with no panel);
 * - the vehicle is `openTopVehicle` of the mission's vehicle and satellite;
 * - one `planMission`, and the insertion probe (`probeInsertion`, point
 *   mass) only when `wantsCheckFlight` says so — the panel's gate (`refreshInsertionProbe`), not
 *   the readiness review's, which always flies it for a vehicle of one's own;
 * - `missionVerdict` with no armed failure (the hand-off arms none) and no
 *   site reassignment (the mission names its own site).
 * tests/d06-satellite-verdict.test.ts checks it against the verdict of the
 * mission the Launch section reads back from the document.
 *
 * A caution for a turn of the plane is only settled by the mission flown to its end
 * (src/config/mission-ahead.ts). `designCheck` is the verdict's input and the
 * mission's configuration, so that the page can have it flown in a worker and
 * read the verdict again with what it came to (`designVerdict`'s third argument),
 * as the panel does, without a second plan or check flight.
 *
 * `designRockets` asks the same question of each vehicle the satellite
 * designer offers, and keeps those the verdict does not fail: the rockets
 * that can fly it, from the same verdict and no new physics. The verdict does
 * not ask whether the satellite goes into the fairing, and GOES-16's list began
 * with Proton-M, of which the page says that it does not fit. So each rocket
 * carries what the page's own estimate says (`fairingFit`), and those whose
 * fairing is smaller than the satellite stand last (`rocketGroups`; the plan's
 * §7.5).
 *
 * Cost, measured in node on the shared 4-core machine on 2027-01-01 for the
 * fourteen templates on the 22 vehicles on offer (median of three rounds,
 * warm): a verdict is under 2 ms unless the probe flies, then 99 to 636 ms
 * (half of them under 230); the whole fleet 0.7 to 2.4 s for one design. The
 * probe flies for 69 of the 308 pairs. Another 94 are marginal too but are
 * refused before its flight is read (`wantsCheckFlight`); with theirs the fleet
 * took 1.3 to 5.2 s on the same machine and day. So the page works the
 * picked vehicle's verdict out once the typing pauses, and the fleet's a
 * vehicle at a time between frames, keeping each (src/ui/build/satellite-fly.ts).
 *
 * DOM-free; the verdict's text comes through `t()` inside `missionVerdict`
 * (src/config/verdict.ts, which runs in node). It reads the planner and the
 * probe, never the propagator (tests/propagator.test.ts).
 */
import type { MissionPlan } from '../physics/mission';
import { planMission, resolveTarget } from '../physics/mission';
import { probeForVerdict } from '../physics/autotune';
import type { MissionConfig } from '../types';
import type { MissionEnd } from '../config/mission-ahead';
import { RAD } from '../physics/constants';
import { siteById } from '../data/sites';
import { missionSatellite } from '../data/satellites';
import { missionVehicle, openTopVehicle } from '../data/vehicles';
import { designable } from '../config/designed-ascent';
import { missionVerdict, wantsCheckFlight, type Feasibility, type VerdictInput } from '../config/verdict';
import { fairingFit } from '../config/satellite-spec';
import { missionConfigFromState } from '../lessons/config';
import { designMission, satelliteSpecFromDesign, type DesignFlight } from './satellite-launch';
import type { SatelliteDesign } from './satellite-spec';

/** What the verdict on a flight is made from, and the mission it is about. */
export interface DesignCheck { input: VerdictInput; cfg: MissionConfig }

/** The plan, the check flight where one is due, and the rest that the setup panel would judge "Fly it"'s mission by (see the module's note). */
export function designCheck(design: SatelliteDesign, f: DesignFlight): DesignCheck {
  const s = designMission(design, f);
  const cfg = missionConfigFromState(s);
  const satellite = missionSatellite(s);
  const spec = openTopVehicle(missionVehicle(s), satellite, s);
  const site = siteById(s.siteId);
  let plan: MissionPlan | null = null;
  try { plan = planMission(cfg, site, spec); } catch { plan = null; }
  const input: VerdictInput = {
    spec, site, orbit: s.orbit, satellite, payloadMass: s.payloadMass,
    inclinationDeg: resolveTarget(s.orbit, site, s.launchTime).inclination * RAD,
    plan, insertion: null, designable: designable(s), rigid: s.dynamics?.model === 'sixDof', failureMode: s.failure.mode, siteReassigned: false,
  };
  if (wantsCheckFlight(input)) try { input.insertion = probeForVerdict(cfg); } catch { /* judged without it */ }
  return { cfg, input };
}

/** The setup panel's verdict on the mission "Fly it" would hand over (see the module's note); `ahead` as the panel has it once the mission is flown ahead. */
export const designVerdict = (design: SatelliteDesign, f: DesignFlight, ahead?: MissionEnd | null): Feasibility =>
  missionVerdict({ ...designCheck(design, f).input, ahead });

/** A vehicle the designer offers, and the verdict on flying the design with it. */
export interface DesignRocket {
  flight: DesignFlight;
  verdict: Feasibility;
  /** its fairing is smaller than the satellite (`tooSmallFor`) */
  tooSmall?: boolean;
}

/** Whether a rocket is too small for the design: by the page's estimate the satellite is larger than the fairing itself, and the page says that it does not fit. Not one of which it says that it may not. */
export function tooSmallFor(design: SatelliteDesign): (f: DesignFlight) => boolean {
  const satellite = satelliteSpecFromDesign(design);
  return (f) => fairingFit(f.vehicle, satellite).verdict === 'tooBig';
}

/**
 * Of the flights given — one per vehicle the designer offers, each as "Fly
 * it" would make it — those whose verdict is not a failure ("Ready to fly"
 * or "Flyable, with a caution"), in the order given. `verdictOf` is
 * `designVerdict`; the page passes the same function behind its cache,
 * since it works the fleet out a vehicle at a time between frames.
 */
export function designRockets(
  design: SatelliteDesign, flights: readonly DesignFlight[], verdictOf: (design: SatelliteDesign, f: DesignFlight) => Feasibility = (d, f) => designVerdict(d, f),
): DesignRocket[] {
  const small = tooSmallFor(design);
  return flights.map((flight) => ({ flight, verdict: verdictOf(design, flight), tooSmall: small(flight) })).filter((r) => r.verdict.level !== 'fail');
}

/** Where a caution stands among the cautions: one that is no matter of arriving, or that the mission flown ahead has cleared; one not flown yet; one that may miss. */
const cautionRank = (v: Feasibility): number => (v.mayMiss ? 2 : v.ahead === 'open' ? 1 : 0);

/** The rockets that can fly it, by the lines they are listed under. */
export interface RocketGroups { ready: DesignRocket[]; caution: DesignRocket[]; misses: DesignRocket[]; tooSmall: DesignRocket[] }

/**
 * The rockets that can fly it in the order they are listed: ready, with a caution, those on which the mission flown ahead
 * misses, and last, whatever their verdict, those whose fairing is smaller than the satellite, in that same order among themselves.
 */
export function rocketGroups(can: readonly DesignRocket[]): RocketGroups {
  const byVerdict = (rockets: readonly DesignRocket[]): Omit<RocketGroups, 'tooSmall'> => {
    const warned = rockets.filter((r) => r.verdict.level === 'warn');
    return {
      ready: rockets.filter((r) => r.verdict.level === 'ok'),
      caution: warned.filter((r) => r.verdict.ahead !== 'misses').sort((a, b) => cautionRank(a.verdict) - cautionRank(b.verdict)),
      misses: warned.filter((r) => r.verdict.ahead === 'misses'),
    };
  };
  const small = byVerdict(can.filter((r) => r.tooSmall));
  return { ...byVerdict(can.filter((r) => !r.tooSmall)), tooSmall: [...small.ready, ...small.caution, ...small.misses] };
}
