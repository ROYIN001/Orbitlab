/**
 * The pre-flight feasibility verdict (audit B12).
 *
 * `missionVerdict` is the pure half of `SetupPanel.feasibility()` so that it
 * can be pinned without a DOM — the suite runs in `environment: 'node'`, and
 * the panel needs a document the moment it is constructed.
 *
 * The specs here are **synthetic on purpose**. The first version of this
 * feature was demonstrated against `soyuz21a`'s shipping `payloadLEO`, and the
 * demonstration stopped reproducing the moment another wave revised that
 * number from 7 020 to 7 430 kg: the feature was fine, the evidence was not.
 * A verdict test should pin the rule, not a figure owned by `src/data`.
 *
 * The two exceptions are at the bottom, and both are deliberate: the
 * range-safety corridor and the capability arithmetic are claims ABOUT the
 * shipped data and about the mission planner, so they are tested against the
 * real sites, the real fleet and the real `planMission` — down to the fleet
 * matrix's own exclusion tables, which is the only way "the verdict agrees with
 * the acceptance suite" can be checked rather than asserted (release review 2,
 * majors #2 and #3).
 */
import { describe, expect, it } from 'vitest';
import { marginalMission, missionVerdict, missionCapability, orbitClassOf, ratedPayload, reachableFromSite, SetupPanel, type VerdictInput } from '../src/ui/panel';
import { orbitGap } from '../src/config/verdict-core';
import { siteById, type SiteExtra } from '../src/data/sites';
import { missionLoads, vehicleById } from '../src/data/vehicles';
import { missionSatellite, satelliteById } from '../src/data/satellites';
import { orbitById } from '../src/data/orbits';
import { apsisTolerance, launchWindows, perigeeTolerance, planMission, resolveTarget } from '../src/physics/mission';
import { probeInsertion } from '../src/physics/autotune';
import { guidanceForVehicle, DEFAULT_FAILURE } from '../src/physics/defaults';
import { MU_EARTH, R_EARTH, RAD } from '../src/physics/constants';
import { t, tFor } from '../src/i18n';
import { siteName } from '../src/ui/names';
import { allCases, caseKey, fleetCases, BEYOND_CAPABILITY, ARCHITECTURE, LAUNCH_TIME } from './fleet-harness';
import { watchMissionSettings } from '../src/ui/watch-missions';
import { missionConfigFromState } from '../src/lessons/config';
import type { MissionConfig, OrbitSpec, VehicleSpec } from '../src/types';

const spec = { id: 'testbed', name: 'Testbed-1', payloadLEO: 10000, payloadGTO: 3000, payloadSSO: 8000 } as unknown as VehicleSpec;
// A synthetic range with a corridor about as wide as the widest real one
// (Vandenberg's reaches 105.0°), so the rating rules below are never decided by
// geometry. It needs a real azimuth window: the corridor is measured from the
// window (`corridorReach`), and at 28° N a 340–120° window reaches 105.1°.
const site = {
  id: 'testrange', name: 'Test Range', latitude: 28, minInclination: 28.5, maxInclination: 105.1,
  azimuthMin: 340, azimuthMax: 120, descendingForPolar: false,
} as unknown as SiteExtra;
const leo = { id: 'leo', name: 'LEO', perigee: 500e3, apogee: 500e3, inclination: 45, argPerigee: 0, raanMode: 'free' } as unknown as OrbitSpec;
const gto = { ...leo, id: 'gto', apogee: 35786e3 } as OrbitSpec;
const sso = { ...leo, id: 'sso', inclination: 97.8, raanMode: 'ltan' } as OrbitSpec;

const base = {
  spec, site, orbit: leo, satellite: satelliteById('cubesats'), payloadMass: 4000, inclinationDeg: 45,
  // No plan: the verdict then judges the mass and the corridor only, which is
  // exactly what `SetupPanel` does when `planMission` throws.
  plan: null, failureMode: 'none' as const, siteReassigned: false,
};

describe('mission verdict', () => {
  it('measures the payload against the rating of the orbit class', () => {
    expect(orbitClassOf(leo)).toBe('leo');
    expect(orbitClassOf(gto)).toBe('gto');
    expect(orbitClassOf(sso)).toBe('sso');
    expect(ratedPayload(spec, 'sso')).toEqual({ cap: 8000, cls: 'sso' });
    // no published SSO figure: judged on LEO and says which figure it used
    expect(ratedPayload({ ...spec, payloadSSO: undefined } as VehicleSpec, 'sso')).toEqual({ cap: 10000, cls: 'leo' });
  });

  it('warns when a suborbital ship would bring home more than it has been flown home with', () => {
    const starship = vehicleById('starship');
    const flight5 = { ...base, spec: starship, site: siteById('starbase'), inclinationDeg: 26.2,
      orbit: { ...leo, id: 'custom', perigee: -15e3, apogee: 213e3, inclination: 26.2, suborbital: true } as OrbitSpec };
    expect(missionVerdict({ ...flight5, payloadMass: 0 }).level).toBe('ok');
    expect(missionVerdict({ ...flight5, payloadMass: 30000 }).level).toBe('ok');
    const heavy = missionVerdict({ ...flight5, payloadMass: 60000 });
    expect(heavy.level).toBe('warn');
    expect(heavy.text).toMatch(/flown home with at most 30,000 kg/);
    // an orbit keeps its payload; nothing to bring home
    expect(missionVerdict({ ...flight5, orbit: leo, payloadMass: 60000 }).text).not.toMatch(/flown home/);
  });

  it('reports a comfortable margin as ready', () => {
    const v = missionVerdict(base);
    expect(v.level).toBe('ok');
    expect(v.text).toContain('Ready to simulate');
  });

  it('fails a payload over the rating for that class', () => {
    const v = missionVerdict({ ...base, orbit: gto, payloadMass: 4000 });
    expect(v.level).toBe('fail');
    expect(v.text).toContain('exceeds');
  });

  it('warns at and above 90 % of the rating', () => {
    const v = missionVerdict({ ...base, payloadMass: 9500 });
    expect(v.level).toBe('warn');
    expect(v.text).toContain('Tight margin');
    // Inclusive: the fleet matrix's own 90 % rows land exactly on this line and
    // several of them are `BEYOND_CAPABILITY`, so 90.0 % is already tight.
    expect(missionVerdict({ ...base, payloadMass: 9000 }).level).toBe('warn');
    expect(missionVerdict({ ...base, payloadMass: 8999 }).level).toBe('ok');
  });

  it('warns about an unreachable inclination and about an armed failure', () => {
    expect(reachableFromSite(site, 20)).toBe(false);
    expect(reachableFromSite(site, 97.8)).toBe(true); // 82.2° plane, seen from the south
    const inc = missionVerdict({ ...base, inclinationDeg: 20 });
    expect(inc.level).toBe('warn');
    expect(inc.text).toContain('unreachable');
    const armed = missionVerdict({ ...base, failureMode: 'engineOut' });
    expect(armed.level).toBe('warn');
    expect(armed.text).toContain('Failure armed');
  });

  /**
   * Release review 2, minor #4. The `tight` branch used to return before the
   * `failureArmed` one, so the shipped default mission — permanently tight at
   * 96 % of the rating — never reported an armed failure at all: arming
   * "Range-safety destruct" left the note reading "Tight margin…" and the
   * flight then ended with `evt.ftsCommanded` at T+70 s. The armed failure is
   * now written first and every other clause follows it.
   */
  it('always reports an armed failure, whatever else the verdict says', () => {
    const tightAndArmed = missionVerdict({ ...base, payloadMass: 9500, failureMode: 'rangeSafety' });
    expect(tightAndArmed.level).toBe('warn');
    expect(tightAndArmed.text).toContain('Failure armed');
    expect(tightAndArmed.text).toContain('Tight margin');
    // …including on the verdicts that are already failures
    const overAndArmed = missionVerdict({ ...base, payloadMass: 12000, failureMode: 'engineOut' });
    expect(overAndArmed.level).toBe('fail');
    expect(overAndArmed.text).toContain('Failure armed');
    expect(overAndArmed.text).toContain('exceeds');
  });

  /**
   * The regression this file exists for. `siteReassigned` used to be set when
   * a vehicle change forced a different launch site and then never cleared,
   * which pinned the note to "this vehicle does not fly from the previous
   * site" for the rest of the session: every later tight margin, armed failure
   * or ready verdict was masked. The panel now clears the flag at the end of
   * `changed()`, i.e. as soon as the note has been rendered once, so the very
   * next edit reports the mission again.
   */
  it('reports the site change once and then reports the mission again', () => {
    const notice = missionVerdict({ ...base, payloadMass: 9500, siteReassigned: true });
    expect(notice.level).toBe('warn');
    expect(notice.text).toContain('does not fly from the previous site');
    // same state, notice consumed: the margin is visible again
    const after = missionVerdict({ ...base, payloadMass: 9500, siteReassigned: false });
    expect(after.text).toContain('Tight margin');
    const armed = missionVerdict({ ...base, failureMode: 'engineOut', siteReassigned: false });
    expect(armed.text).toContain('Failure armed');
  });

  it('never lets the site notice outrank a mission that cannot fly', () => {
    const over = missionVerdict({ ...base, payloadMass: 12000, siteReassigned: true });
    expect(over.level).toBe('fail');
    const none = missionVerdict({ ...base, spec: { ...spec, payloadGTO: 0 } as VehicleSpec, orbit: gto, payloadMass: 100, siteReassigned: true });
    expect(none.level).toBe('fail');
    expect(none.text).toContain('no published');
  });
});

// ---------------------------------------------------------------------------
// Against the real data: the range-safety corridor and the capability tables
// ---------------------------------------------------------------------------

/** A mission as the panel sets it up, with its plan. */
function missionOf(vehicleId: string, siteId: string, orbitId: string | OrbitSpec, satelliteId: string, mass?: number, boosterRecovery = false) {
  const site = siteById(siteId);
  const orbit = typeof orbitId === 'string' ? orbitById(orbitId) : orbitId;
  const spec = missionLoads(vehicleById(vehicleId), { siteId, orbit });
  const satellite = satelliteById(satelliteId);
  const payloadMass = mass ?? satellite.mass;
  const cfg: MissionConfig = {
    vehicleId, satelliteId, siteId, orbit,
    // These cases isolate vehicle capability; plane-window warnings have a
    // dedicated test, so use a valid window when the preset constrains it.
    launchTime: orbit.raanMode === 'free' ? LAUNCH_TIME : (launchWindows(orbit, site, LAUNCH_TIME, 1)[0]?.time ?? LAUNCH_TIME),
    guidance: guidanceForVehicle(spec, undefined, undefined, payloadMass), guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery, payloadMassOverride: payloadMass,
  };
  return { site, orbit, spec, satellite, payloadMass, cfg, plan: planMission(cfg, site, spec) };
}

/**
 * The gate of `SetupPanel.refreshInsertionProbe` (`marginalMission`), written out rather than imported: the insertion is flown when the
 * ascent stages are short of the orbit they are aimed at, or keep little for the burns after it, when a kick stage cannot make those
 * burns without the payload's engine, when the payload is at 85 % of the rating or above, when the core is held back beside its strap-ons, when a slow last stage has the end of the ascent to fly, or when
 * nothing burns after the insertion. Held against the product's in one test of its own.
 */
function gateByHand({ spec, satellite, payloadMass, plan, orbit }: ReturnType<typeof missionOf>): boolean {
  const capability = missionCapability(spec, satellite, payloadMass, plan);
  const { cap } = ratedPayload(spec, orbitClassOf(orbit));
  const turn = Math.abs(plan.target.inclination - plan.ascentInclination) * RAD;
  const there = Math.abs(plan.insertionApoapsis - plan.target.apogee) <= apsisTolerance(plan.target.apogee) && Math.abs(plan.insertionAltitude - plan.target.perigee) <= perigeeTolerance(plan.target);
  const last = !plan.target.suborbital && (plan.burns.length === 0 || (!capability.relights && there && turn <= 0.3));
  // what the ascent's own stages keep for the burns, by the speeds at the two perigees, against what those burns ask and 1,100 m/s more, or 2,300 where the last stage lights under 0.32 g;
  // a kick stage pays for the burns, and is asked about too where a full one cannot without the payload's own engine, or has under 100 m/s over them
  const speed = (pe: number, ap: number) => Math.sqrt(MU_EARTH * (2 / (R_EARTH + pe) - 2 / (2 * R_EARTH + pe + ap)));
  const kept = plan.ascentMargin + speed(plan.target.perigee, plan.target.apogee) - speed(plan.insertionAltitude, plan.insertionApoapsis);
  const top = spec.stages.at(-1)!, lights = top.engine.count * top.engine.thrustVac / (top.dryMass + top.propellantMass + payloadMass) / 9.80665;
  const thin = !plan.target.suborbital && plan.inclinationReachable && !capability.stranded && capability.burnShortfall === 0
    && (plan.weakFinalStage ? kept < 1100 || capability.afterAscent - capability.spacecraftDv < plan.dvEstimateBurns + 100
      : kept < (capability.relights ? plan.dvEstimateBurns : 0) + (lights < 0.32 ? 2300 : 1100));
  return capability.ascentShortfall > 0 || (cap > 0 && (payloadMass >= cap * 0.85 || last || thin)) || spec.stages[0].throttleWithBoosters !== undefined
    || spec.lowOrbitLoad !== undefined || (plan.weakFinalStage && plan.ascentMakeUp > 0);
}

/** The verdict for a real mission, planned by the real planner and, when the product's own gate asks for it, flown by the real simulation. */
function verdictFor(vehicleId: string, siteId: string, orbitId: string | OrbitSpec, satelliteId: string, mass?: number, extra: Partial<VerdictInput> = {}, boosterRecovery = false) {
  const { site, orbit, spec, satellite, payloadMass, cfg, plan } = missionOf(vehicleId, siteId, orbitId, satelliteId, mass, boosterRecovery);
  const insertion = marginalMission(spec, satellite, payloadMass, plan, orbit) ? probeInsertion(cfg) : null;
  return {
    spec,
    plan,
    insertion,
    verdict: missionVerdict({
      spec, site, orbit, satellite, payloadMass,
      inclinationDeg: resolveTarget(orbit, site, LAUNCH_TIME).inclination * RAD,
      plan, insertion, failureMode: 'none', siteReassigned: false, ...extra,
    }),
  };
}

describe('mission verdict · an ascent designed for the mission (S20-LV, LV-3b)', () => {
  // The standard guidance falls short, but the app can search for an ascent of
  // the mission's own: a warning that names the way out, not a refusal.
  const short = { reachesOrbit: false } as unknown as VerdictInput['insertion'];
  it('warns instead of failing when the ascent can be designed', () => {
    expect(missionVerdict({ ...base, insertion: short, designable: true })).toMatchObject({ level: 'warn', text: tFor('en', 'setup.verdict.standardShort', { vehicle: 'Testbed-1' }) });
    expect(missionVerdict({ ...base, insertion: short })).toMatchObject({ level: 'fail', text: tFor('en', 'setup.verdict.noInsertion', { vehicle: 'Testbed-1' }) });
  });
  it('leaves the other failures as they are: a designed ascent does not mend a mass over the rating', () => {
    const over = { ...base, payloadMass: 40000 };
    expect(missionVerdict({ ...over, designable: true })).toEqual(missionVerdict(over));
    expect(missionVerdict(over).level).toBe('fail');
  });
});

describe('mission verdict · range-safety corridor', () => {
  /**
   * Release review 2, major #2, with the two cases it names.
   *
   * Starbase declares 26–31.8° behind an 80–110° azimuth window; Xichang
   * 28.5–31° behind 94–104°, which is why it is the geostationary site and
   * never flies polar. Both were reachable through the normal UI with no state
   * poking — pick Starship, pick Starbase, click the ISS preset — and the app
   * planned the 51.64° mission, inserted at 420 × 410 km and called it
   * "Ready to simulate · 7 150 kg of 100 000 kg rated to LEO".
   */
  it('fails a target above the site corridor, for the planner and the verdict alike', () => {
    // The verdict shows the inclination limits after converting site latitude
    // from geodetic to geocentric (S20 W-L), rounded to one decimal place.
    for (const [vehicle, siteId, orbit, upper] of [
      ['starship', 'starbase', 'iss', '31.7'],
      ['longmarch3be', 'xichang', 'sso', '30.8'],
    ] as const) {
      const { plan, verdict } = verdictFor(vehicle, siteId, orbit, 'cubesats');
      expect(plan.inclinationReachable, `${vehicle}/${siteId}/${orbit}`).toBe(false);
      expect(verdict.level, `${vehicle}/${siteId}/${orbit}: ${verdict.text}`).toBe('fail');
      expect(verdict.text).toContain('range-safety corridor');
      expect(verdict.text).toContain(`–${upper}°`);
    }
  });

  it('leaves the missions those sites really fly alone', () => {
    // Starbase flies Starship to its own 26-31.8° band; Xichang is the GTO site.
    expect(verdictFor('starship', 'starbase', 'leo', 'cubesats').verdict.text).not.toContain('range-safety corridor');
    expect(verdictFor('longmarch3be', 'xichang', 'gto', 'cubesats').verdict.text).not.toContain('range-safety corridor');
    // …and so is the app's own default mission, from a site whose corridor
    // reaches 91.8°.
    const dflt = verdictFor('soyuz21a', 'baikonur', 'iss', 'crew');
    expect(dflt.plan.inclinationReachable).toBe(true);
    expect(dflt.verdict.text).not.toContain('range-safety corridor');
  });

  it('does not call a target BELOW the minimum a corridor violation', () => {
    // Plesetsk declares 62.8° and the ISS plane is 51.64°: unreachable from
    // there, but as a plane change at apogee rather than as a heading the range
    // forbids. (What this particular stack then says is that it cannot AFFORD
    // the 11° plane change — 1 571 m/s of burns against the crew ship's 379 —
    // which is the capability check doing its job on top of the geometry.)
    const { plan, verdict } = verdictFor('soyuz21a', 'plesetsk', 'iss', 'crew');
    expect(plan.inclinationReachable).toBe(false);
    expect(plan.planeChangeDeg).toBeGreaterThan(10);
    expect(verdict.text).not.toContain('range-safety corridor');
  });
});

/**
 * Rows the fleet matrix excludes that a pre-flight verdict cannot see, with the
 * measurement that says why. The list is asserted to be exactly right in both
 * directions below, so it cannot quietly grow. It is empty: its one row,
 * `pslvxl/gto/50`, was short only in the ascent losses, which no static budget
 * carries, and the ascent plan (docs/PHYSICS.md §5.1) flies it.
 */
const STATICALLY_INVISIBLE: Record<string, string> = {};

describe('mission verdict · agrees with the fleet acceptance suite', () => {
  const byKey = new Map(allCases().map((c) => [caseKey(c), c]));
  const rows = (table: Record<string, string>): string[] => Object.keys(table).sort();

  /**
   * Release review 2, major #3: the verdict showed a green "Ready to simulate"
   * for combinations the project's own suite already classifies as unable to
   * reach the target, so the user was promised success and handed a miss. Long
   * March 2D / Jiuquan / SSO 600 km with the 300 kg dispenser was the measured
   * case: verdict level 'ok', flight ending at 607 × 187 km with
   * `evt.noStagesLeft`, `evt.insufficientDv` and `evt.offTargetOrbit`.
   *
   * Both exclusion tables are iterated, not a hand-picked case: every row the
   * suite files as beyond the vehicle (`BEYOND_CAPABILITY`) or beyond the
   * architecture (`ARCHITECTURE`) has to come out as something other than
   * ready.
   */
  for (const [name, table] of [['BEYOND_CAPABILITY', BEYOND_CAPABILITY], ['ARCHITECTURE', ARCHITECTURE]] as const) {
    it(`is never 'ready' for a ${name} row`, () => {
      const ready: string[] = [];
      for (const key of rows(table)) {
        if (key in STATICALLY_INVISIBLE) continue;
        const c = byKey.get(key)!;
        const { verdict } = verdictFor(c.vehicle, c.site, c.orbit, 'cubesats', c.mass);
        if (verdict.level === 'ok') ready.push(`${key}: ${verdict.text}`);
      }
      expect(ready, `the suite excludes these, the verdict promises them:\n${ready.join('\n')}`).toEqual([]);
    }, 60_000); // flies an insertion probe per marginal row: seconds, not the 5 s unit-test default
  }

  it('keeps the list of rows it cannot see honest', () => {
    // An entry that HAS become visible must leave the list, and an entry that
    // names a row the suite no longer excludes must leave with it.
    for (const key of Object.keys(STATICALLY_INVISIBLE)) {
      expect(BEYOND_CAPABILITY[key] ?? ARCHITECTURE[key], `${key} is no longer an exclusion`).toBeDefined();
      const c = byKey.get(key)!;
      const { verdict } = verdictFor(c.vehicle, c.site, c.orbit, 'cubesats', c.mass);
      expect(verdict.level, `${key} is visible after all — remove it from STATICALLY_INVISIBLE`).toBe('ok');
    }
  });

  /**
   * The Long March 2D case from the review, in full: the same vehicle, site and
   * orbit the app offers, with the payload the panel defaults to for a
   * sun-synchronous mission.
   */
  it('reports Long March 2D to a 600 km sun-synchronous orbit as beyond the stack', () => {
    const { plan, verdict } = verdictFor('longmarch2d', 'jiuquan', 'sso', 'cubesats');
    const cap = missionCapability(vehicleById('longmarch2d'), satelliteById('cubesats'), 300, plan);
    expect(cap.singleShot).toBe(true);   // two hypergolic stages, no restart, inert payload
    expect(cap.stranded).toBe(true);     // …and direct insertion closes at 200 km, not 600
    expect(verdict.level).toBe('fail');
    expect(verdict.text).toContain('no restartable upper stage');
    // The same launcher with the payload class it really flies — a spacecraft
    // with its own engine — is a mission, and says so. One of 22 N needs more
    // than half a revolution for the way, and is told that it can miss.
    const real = verdictFor('longmarch2d', 'jiuquan', 'sso', 'weather', 650);
    expect(real.verdict.level, real.verdict.text).toBe('ok');
    expect(verdictFor('longmarch2d', 'jiuquan', 'sso', 'earthObs', 650).verdict).toMatchObject({ level: 'warn', text: t('setup.verdict.ownEngine') });
  });

  /**
   * The reported defect, on the verdict side.
   *
   * Proton-M / Briz-M + the 7.15 t crew ship from Baikonur to the ISS used to
   * read amber — "the ascent stages are 393 m/s short of this orbit: the upper
   * stage has to make up the difference" — and the flight then broke up at
   * 46 kPa 668 s after its own SECO. The note was making a claim (that the
   * Briz-M can make up the difference) that is true at one payload and false at
   * another, and nothing in the static budget separates the two: the term that
   * decides it — how far 19.6 kN sinks closing the gap — is CUBIC in a shortfall
   * the loss allowance only knows to ±500 m/s. The ascent plan of December 2026
   * hands the Briz-M a climbing arc, and the 7.15 t mission flies: the line now
   * lies between 8 and 8.1 t (9 and 10 t before Proton-M's first stage had its
   * published thrust, docs/VALIDATION.md F21).
   *
   * So the verdict flies it. Both halves are asserted, because a red verdict
   * that is red for everything would be no better than an amber one that is
   * amber for everything.
   */
  it('reports Proton-M with 10 t to the ISS as beyond the stack, and the 7.15 t crew ship as a mission', () => {
    const heavy = verdictFor('protonm', 'baikonur', 'iss', 'crew', 10000);
    expect(heavy.insertion?.reachesOrbit, 'the probe should have been run and should fail').toBe(false);
    expect(heavy.verdict.level, heavy.verdict.text).toBe('fail');
    expect(heavy.verdict.text).toContain('does not reach orbit');
    // …and it is the plan that says it is marginal enough to be worth flying.
    expect(heavy.plan.ascentMargin).toBeLessThan(0);
    expect(heavy.plan.weakFinalStage).toBe(true);

    const light = verdictFor('protonm', 'baikonur', 'iss', 'crew', 7150);
    expect(light.insertion?.reachesOrbit, 'the same stack 2.85 t lighter').toBe(true);
    expect(light.verdict.level, light.verdict.text).toBe('warn');
    // The amber note is now only said when it is true.
    expect(light.verdict.text).toContain('upper stage has to make up the difference');
  }, 60000);

  /**
   * The probe can only ever make a verdict worse, so the thing to guard is the
   * other direction: every row the acceptance suite FLIES has to survive it.
   * `angaraa5/leo/25` and `angaraa5/sso/25` were the reason the verdict does not
   * compute this statically: the static sink arithmetic called them beyond
   * capability and they delivered their orbits. Angara-A5's published figures
   * put the second beyond it (docs/VALIDATION.md, F17); the first is delivered
   * still, and so is `angaraa5/gto/90`, which sank 293 km by that arithmetic from 250.
   */
  it('never fails a row the acceptance suite flies', () => {
    const wrong: string[] = [];
    for (const c of fleetCases()) {
      const { verdict, insertion } = verdictFor(c.vehicle, c.site, c.orbit, 'cubesats', c.mass);
      if (verdict.level === 'fail') wrong.push(`${caseKey(c)}: ${verdict.text}`);
      if (insertion && !insertion.reachesOrbit) wrong.push(`${caseKey(c)}: the probe says it does not reach orbit`);
    }
    expect(wrong, `the suite flies these, the verdict refuses them:\n${wrong.join('\n')}`).toEqual([]);
  }, 300000);

  /**
   * Falcon Heavy with its boosters coming home hands its second stage over low
   * and slow, and that costs more than the loss allowance: it is lost with
   * hundreds of m/s of margin on paper. Until 2026-12-28 the sum of its Δv ran
   * the throttled core dry with the strap-ons, 500 m/s too little, and that
   * alone sent most of these missions to the probe; counted right, the panel
   * called 32 to 36 t to 500 km ready, and all of them are lost. What the
   * flights do: 28 t arrive, 30 t are left on 129 × 1 894 km with nothing in
   * the tanks, 33 t fall back; to the station 24 t, 26 t and 30 t. To 200 km
   * the plan has no burn of its own and still 30 t are left on 129 × 1 901 km.
   * On the FAA's propellant (2026-12-30) the second stage is 1.8 t lighter where it is
   * handed over low, climbs better and arrives with more: 31 t to 500 km, 27 t to the
   * station; 32 and 28 t are left short with nothing in the tanks, 35 and 31 t fall back.
   * With the core at 50 % and 16° of pitch (2026-12-31) 30 and 26 t arrive, 31 and 27 t are left short.
   */
  const circle200: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: 200e3, apogee: 200e3, inclination: 28.6, raanMode: 'free' };
  it.each([
    ['leo', 30000, 'ok', ''], ['leo', 31000, 'warn', 'has 0 m/s left, and this orbit is at least 365 m/s away'], ['leo', 35000, 'fail', 'does not reach orbit'],
    ['iss', 26000, 'ok', ''], ['iss', 27000, 'warn', 'has 0 m/s left'], ['iss', 31000, 'fail', 'does not reach orbit'],
    [circle200, 30000, 'ok', ''], [circle200, 32000, 'warn', 'has 0 m/s left'], [circle200, 35000, 'fail', 'does not reach orbit'],
  ] as const)('flies Falcon Heavy with its boosters coming home before it says yes: %o, %i kg, %s', (orbit, mass, level, says) => {
    const { plan, insertion, verdict } = verdictFor('falconheavy', 'cape', orbit, 'cubesats', mass, {}, true);
    // the budget alone calls all of them ready but the heaviest two, which it leaves with 197 and 26 m/s
    expect(plan.ascentMargin).toBeGreaterThan(mass < 35000 ? 250 : 0);
    expect(insertion?.reachesOrbit).toBe(level !== 'fail');
    expect(verdict.level, verdict.text).toBe(level);
    expect(verdict.text).toContain(says);
  });

  /**
   * Soyuz-2.1b's Fregat, loaded with 2 500 kg for a low orbit (docs/VALIDATION.md, F22), is light enough to count as a stage
   * of the ascent, and the loss allowance is some 800 m/s short for one that slow: the budget alone calls 7.3 t to 500 km
   * ready with 700 m/s to spare, and the Fregat runs dry on the way.
   */
  const circleAt = (km: number, inclination: OrbitSpec['inclination'] = 'site'): OrbitSpec => ({ ...orbitById('leo'), id: 'custom', perigee: km * 1e3, apogee: km * 1e3, inclination, raanMode: 'free' });
  const circle1500: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: 1500e3, apogee: 1500e3, inclination: 70, raanMode: 'free' };
  it.each([
    ['baikonur', 'leo', 6700, 'ok'], ['baikonur', 'leo', 7300, 'warn'], ['plesetsk', 'polar', 5600, 'ok'], ['plesetsk', 'polar', 6200, 'warn'],
    ['vostochny', circle1500, 5000, 'ok'], ['vostochny', circle1500, 5800, 'warn'],
  ] as const)('flies Soyuz-2.1b with a Fregat loaded for a low orbit before it says yes: %s, %o, %i kg, %s', (site, orbit, mass, level) => {
    const { plan, insertion, verdict } = verdictFor('soyuz21b', site, orbit, 'cubesats', mass);
    expect(plan.weakFinalStage).toBe(false);
    expect(plan.ascentMargin).toBeGreaterThan(700); // the budget alone calls every one of them ready
    expect(insertion).not.toBeNull();
    expect(verdict.level, verdict.text).toBe(level);
  });

  /**
   * The same rocket with more on it than the light Fregat can climb with, and with a full one; and Proton-M, whose Briz-M has the end of
   * the ascent to fly before its own burns. All are under 60 % of the rating but the first, with the sum in the black: ready, and lost.
   */
  it.each([
    ['soyuz21b', circleAt(1500), 7600, 'fail', 'does not reach orbit'], ['soyuz21b', circleAt(1500), 5200, 'ok', ''],
    ['soyuz21b', circleAt(3000), 5000, 'warn', 'm/s left, and this orbit is at least'], ['soyuz21b', circleAt(3000), 4000, 'ok', ''],
    ['protonm', circleAt(3000), 8500, 'fail', 'does not reach orbit'], ['protonm', circleAt(3000), 6500, 'ok', ''],
    ['protonm', orbitById('gps'), 6200, 'warn', 'm/s left, and this orbit is at least'], ['protonm', orbitById('gps'), 5000, 'ok', ''],
  ] as const)('flies %s before it says yes wherever a slow last stage ends the ascent: %o, %i kg, %s', (vehicle, orbit, mass, level, says) => {
    const { insertion, verdict } = verdictFor(vehicle, 'baikonur', orbit, 'cubesats', mass);
    expect(insertion).not.toBeNull();
    expect(verdict.level, verdict.text).toBe(level);
    expect(verdict.text).toContain(says);
  });

  /**
   * A circle of up to 300 km is flown to in one burn, cut off on the ellipse of its instant, and judged on the lowest and highest
   * height of its next revolution. These end their ascent with the perigee 11 to 23 km low, and a stage that can light again corrects
   * it (tests/low-circle-correction.test.ts); the check flight waits for that. Until 2026-12-31 nothing did, and the panel said ready.
   */
  const low = (vehicle: string, site: string, km: number, inclination: number, mass: number) => verdictFor(vehicle, site, circleAt(km, inclination), 'cubesats', mass);
  it.each([
    ['ariane5g', 'kourou', 220, 5.2, 4000], ['ariane64', 'kourou', 180, 5.2, 10800], ['falcon9', 'ksc39a', 220, 28.6, 11400], ['longmarch5', 'wenchang', 180, 19.5, 18750],
    ['saturnv', 'ksc39a', 220, 28.6, 88500], ['atlasv551', 'cape', 180, 28.5, 14138], ['longmarch3be', 'xichang', 180, 29.6, 5750], ['starship', 'starbase', 200, 26, 50000],
  ] as const)('calls a low circle ready where the last stage corrects what the cut-off left: %s from %s to %i km at %f°, %i kg', (vehicle, site, km, inclination, mass) => {
    const { plan, insertion, verdict } = low(vehicle, site, km, inclination, mass);
    expect(verdict, verdict.text).toMatchObject({ level: 'ok', cause: 'ready' });
    expect(plan.burns).toEqual([]);
    expect(insertion?.onTarget).toBe(true);
  }, 20_000);

  // Long March 2D and the first R-7 burn once, and close too low or run dry, with hundreds of m/s to spare by the budget
  it('does not call one ready that nothing can correct', () => {
    const beside = low('longmarch2d', 'jiuquan', 240, 72, 2625);
    expect(beside.verdict, beside.verdict.text).toMatchObject({ level: 'warn', cause: 'margin' });
    expect(beside.verdict.text).toContain('ends in an orbit beside this one, and no burn follows to correct it');
    expect(beside.plan.ascentMargin).toBeGreaterThan(300);
    expect(low('r7sputnik', 'baikonur', 300, 71.7, 332).verdict).toMatchObject({ level: 'fail', cause: 'noInsertion' });
  }, 20_000);

  it.each([
    ['soyuz21a', 'baikonur', 200, 51.6, 3715], ['falcon9', 'cape', 200, 57.6, 11400], ['atlasv551', 'cape', 200, 43, 9425], ['vostokk', 'baikonur', 200, 51.6, 2365],
  ] as const)('still calls ready the one that arrives: %s from %s to %i km at %f°, %i kg', (vehicle, site, km, inclination, mass) => {
    const { insertion, verdict } = low(vehicle, site, km, inclination, mass);
    expect(insertion?.onTarget).toBe(true);
    expect(verdict.level, verdict.text).toBe('ok');
  });

  it('does not fly the check where a burn follows, nor for a ship that comes home: there the budget speaks', () => {
    expect(verdictFor('falcon9', 'cape', 'leo', 'cubesats', 11400).insertion).toBeNull();
    expect(verdictFor('falcon9', 'cape', circleAt(420), 'cubesats', 11400).insertion).toBeNull();
    const flight5: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: -15e3, apogee: 213e3, inclination: 26.2, suborbital: true };
    const { plan, insertion } = verdictFor('starship', 'starbase', flight5, 'cubesats', 0);
    expect(plan.burns).toEqual([]);
    expect(insertion).toBeNull();
  });

  /**
   * The sum takes the same losses for every rocket, and measures what is left against the mission's own orbit. Each of these is under
   * 90 % of its rating with 0.3 to 5 km/s to spare by it, and was called ready: the first two never reach an orbit, the others run dry
   * on the way. The lighter one beside each arrives.
   */
  it.each([
    ['vulcan', 'vandenberg', 82.7, 19046, 'fail', 'noInsertion', 18404], ['saturnv506', 'ksc39a', 43.1, 119000, 'fail', 'noInsertion', 105000],
    ['vulcan', 'vandenberg', 112.3, 16050, 'warn', 'margin', 15836], ['atlasv551', 'vandenberg', 112.3, 16777, 'warn', 'margin', 16211],
    ['saturnv506', 'ksc39a', 57.6, 110600, 'warn', 'margin', 106400],
  ] as const)('does not call a heavy payload to 400 km ready by its share of the rating: %s from %s to %f°, %i kg', (vehicle, site, inclination, mass, level, cause, lighter) => {
    const { plan, verdict } = low(vehicle, site, 400, inclination, mass);
    expect(plan.burns.length).toBeGreaterThan(0);
    expect(plan.ascentMargin).toBeGreaterThan(200); // the budget alone calls every one of them ready
    expect(verdict, verdict.text).toMatchObject({ level, cause });
    expect(low(vehicle, site, 400, inclination, lighter).verdict, `${lighter} kg`).toMatchObject({ level: 'ok', cause: 'ready' });
  }, 20_000); // two check flights, of the slowest there are

  // under 85 % of the rating, with 0.8 to 1.6 km/s over the burns by the sum: both run dry, on 260 x 500 km and 788 x 1,993 km
  it.each([['h2a202', 'tanegashima', 500, 90, 8490], ['vulcan', 'vandenberg', 2000, 82.7, 18083]] as const)(
    'flies the check where an ascent costs more than the sum allows: %s from %s to %i km at %f°, %i kg', (vehicle, site, km, inclination, mass) => {
      const { spec, insertion, verdict } = verdictFor(vehicle, site, circleAt(km, inclination), 'cubesats', mass);
      expect(mass / ratedPayload(spec, orbitClassOf(circleAt(km, inclination))).cap).toBeLessThan(0.85);
      expect(insertion).not.toBeNull();
      expect(verdict, verdict.text).toMatchObject({ level: 'warn', cause: 'margin' });
    }, 20_000);

  /**
   * Two of 3,120 missions drawn at random, both under a kick stage, which was asked only whether it can make the burns with the payload's
   * engine helping: the stages below it lose more than the sum has (Electron, before its webcasts were read, fell back with 162 m/s to
   * spare; as it flies now, with 250 kg to 500 km over the poles it has 288 and ends on 196 × 366 km); and the weather satellite has to finish, and runs dry on
   * 2,401 × 10,989 km.
   */
  it('flies the check under a kick stage too', () => {
    const ellipse: OrbitSpec = { ...circleAt(2402, 37.3), apogee: 11171e3 };
    const polar = verdictFor('electron', 'mahia', circleAt(500, 90), 'cubesats', 250);
    expect(polar.plan.ascentMargin).toBeGreaterThan(250);
    expect(polar.verdict).toMatchObject({ level: 'warn', cause: 'margin' });
    expect(polar.verdict.text).toContain('m/s left, and this orbit is at least');
    expect(verdictFor('vegac', 'kourou', ellipse, 'weather', 1800).verdict).toMatchObject({ level: 'warn', text: t('setup.verdict.ownEngine') });
    expect(verdictFor('vegac', 'kourou', circleAt(3152, 15.6), 'comsat', 495).verdict).toMatchObject({ level: 'ok', cause: 'ready' });
  }, 20_000);

  /**
   * What the check flight has left at the cut-off includes what the core under the kick stage still holds, and the core is dropped: the
   * first was ready with 2,672 m/s for 2,256, flew with 2,183, and missed (6,963 × 10,345 km).
   */
  it('does not count what a stage that is dropped still holds', () => {
    const { plan, insertion, verdict } = verdictFor('ariane5g', 'kourou', circleAt(7000, 28.6), 'crew', 7150);
    expect(insertion!.dvLeft).toBeGreaterThan(plan.dvEstimateBurns + 300);
    expect(verdict).toMatchObject({ level: 'warn', text: t('setup.verdict.ownEngine') });
    expect(verdictFor('ariane5g', 'kourou', circleAt(5500, 28.6), 'crew', 7150).verdict).toMatchObject({ level: 'ok', cause: 'ready' });
  });

  /** Arrivals with next to nothing in hand: the first has 1 m/s in the check flight, a point mass, and in six degrees of freedom ends on 270 × 300 km. */
  it('warns where the flight arrives all but dry, by the rocket or by the payload’s own engine', () => {
    const { insertion, verdict } = verdictFor('soyuz21b', 'plesetsk', circleAt(300, 82.7), 'cubesats', 6503);
    expect(insertion).toMatchObject({ onTarget: true });
    expect(insertion!.dvLeft).toBeLessThan(100);
    expect(verdict).toMatchObject({ level: 'warn', text: t('setup.verdict.thinReserve', { left: Math.round(insertion!.dvLeft) }) });
    // a light satellite on 22 N whose whole tank is 25 m/s more than the way the rocket leaves it
    const way: OrbitSpec = { ...circleAt(697, 62.2), apogee: 2476e3 };
    expect(verdictFor('soyuz21a', 'baikonur', way, 'earthObs', 88).verdict).toMatchObject({ level: 'warn', text: t('setup.verdict.ownEngine') });
    // Fregat dry at the orbit, under a satellite that has an engine: in six degrees of freedom that engine needs 11 hours to finish the way
    const dry = verdictFor('soyuz21b', 'plesetsk', { ...circleAt(287, 89.7), apogee: 306e3 }, 'earthObs', 6368);
    expect(dry.insertion).toMatchObject({ onTarget: true, dvLeft: 0 });
    expect(dry.verdict).toMatchObject({ level: 'warn', text: t('setup.verdict.ownEngine') });
  });

  /**
   * Ready, by the sum and by a check flight that arrives, and Electron's kick stage has some 200 m/s of the ascent to fly at 0.04 g. With
   * the propellant it had until its webcasts were read it had 300 to 500 m/s of it, and sank back in six degrees of freedom; these arrive.
   * (250 and 254 kg until 2027-01-02, when Rutherford's rating went from 27.5 to 24.9 kN.)
   */
  it('warns where the kick stage had to finish the ascent', () => {
    for (const kg of [240, 244]) {
      const { plan, insertion, verdict } = verdictFor('electron', 'mahia', circleAt(281, 79.6), 'science', kg);
      expect(plan.ascentMargin).toBeGreaterThan(200);
      expect(insertion!.onTarget).toBe(true);
      expect(verdict).toMatchObject({ level: 'warn', cause: 'margin' });
      expect(verdict.text).toContain(t('setup.verdict.ascentShort', { dv: '@' }).split('@')[1]);
    }
    expect(verdictFor('electron', 'mahia', circleAt(281, 79.6), 'science', 225).verdict).toMatchObject({ level: 'ok', cause: 'ready' });
  });

  /** Every mission of the fleet matrix, and one for each branch of the gate that it does not reach. */
  it('asks for the check flight by the gate written out above', () => {
    const flight5: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: -15e3, apogee: 213e3, inclination: 26.2, suborbital: true };
    const missions = [...allCases().map((c) => missionOf(c.vehicle, c.site, c.orbit, 'cubesats', c.mass)), missionOf('starship', 'starbase', flight5, 'cubesats', 0),
      ...([['h2a202', 'tanegashima', 500, 90, 8490], ['h2a202', 'tanegashima', 500, 90, 6000], ['vulcan', 'vandenberg', 2000, 82.7, 18083], ['vulcan', 'vandenberg', 2000, 82.7, 9000], ['falcon9', 'cape', 420, 51.6, 11400],
        ['falcon9', 'cape', 220, 51.6, 11400], ['soyuz21a', 'vostochny', 200, 51.7, 3715], ['soyuz21a', 'plesetsk', 200, 51.7, 3000], ['protonm', 'baikonur', 3000, 51.6, 8500], ['soyuz21b', 'baikonur', 420, 51.6, 3000],
        ['electron', 'wallops', 337, 48.5, 180], ['vegac', 'kourou', 1726, 30, 900], ['ariane5g', 'kourou', 8014, 30, 2000],
      ] as const).map(([vehicle, site, km, inclination, mass]) => missionOf(vehicle, site, circleAt(km, inclination), 'cubesats', mass))];
    const asks = missions.map(gateByHand);
    expect(missions.map((m) => marginalMission(m.spec, m.satellite, m.payloadMass, m.plan, m.orbit))).toEqual(asks);
    expect(new Set(asks).size).toBe(2);
  }, 20_000);

  it.each([
    ['atlasv551', 'cape', 'gps', 'starlink', 'warn', 'this orbit is at least'], ['longmarch5', 'wenchang', 'glonass', 'starlink', 'warn', 'this orbit is at least'],
    ['h2a202', 'tanegashima', 'gps', 'crew', 'warn', 'this orbit is at least'], ['atlasv551', 'cape', 'gps', 'comsat', 'ok', 'Ready to simulate'],
  ] as const)('knows that a high circle is not cheap because its speed is low: %s from %s to %s with %s', (vehicle, site, orbit, satellite, level, says) => {
    const { plan, insertion, verdict } = verdictFor(vehicle, site, orbit, satellite);
    expect(plan.ascentMargin).toBeGreaterThan(4000); // against the speed at 20,000 km
    expect(insertion).not.toBeNull();
    expect(verdict.level, verdict.text).toBe(level);
    expect(verdict.text).toContain(says);
  });

  /**
   * The rocket cannot burn again, and the catalogue's science satellite, 2.7 t of it, pushes with 22 N: no check flight is needed to know
   * who has to finish. These end on 200 × 810 km for 800, 452 × 459 for 500 and 508 × 512 for 550.
   */
  it('says that the payload has to finish the way with a slow engine of its own, without flying it', () => {
    for (const [vehicle, site, orbit] of [['soyuz21a', 'plesetsk', 'polar'], ['soyuz21a', 'plesetsk', 'leo'], ['vostok8k72k', 'baikonur', 'starlink']] as const) {
      const { insertion, verdict } = verdictFor(vehicle, site, orbit, 'science');
      expect(insertion).toBeNull();
      expect(verdict, verdict.text).toMatchObject({ level: 'warn', cause: 'margin', text: t('setup.verdict.ownEngine') });
    }
    // the crew ship's engine and the weather satellite's are strong enough
    expect(verdictFor('soyuz21a', 'plesetsk', 'leo', 'weather').verdict.level).toBe('ok');
    expect(verdictFor('soyuz21a', 'baikonur', 'iss', 'crew').verdict.text).not.toContain(t('setup.verdict.ownEngine'));
  });

  /** The pad stands at 51.9°, 0.2° over the lowest inclination the site states, and the plan asks for that turn; the mission is judged to 0.3°. */
  it('does not refuse a rocket that burns once for a quarter of a degree of plane that the orbit is allowed', () => {
    const { plan, insertion, verdict } = low('soyuz21a', 'vostochny', 200, 51.7, 3715);
    expect(plan.burns).toHaveLength(1);
    expect(insertion?.onTarget).toBe(true);
    expect(verdict, verdict.text).toMatchObject({ level: 'ok', cause: 'ready' });
    // nor does a satellite have to turn it with its own slow engine
    expect(verdictFor('soyuz21a', 'vostochny', circleAt(200, 51.7), 'science').verdict).toMatchObject({ level: 'ok', cause: 'ready' });
    // eleven degrees are no such thing, and no check is flown for them
    const far = low('soyuz21a', 'plesetsk', 200, 51.7, 3000);
    expect(far.insertion).toBeNull();
    expect(far.verdict.level, far.verdict.text).toBe('fail');
  });

  /** The stack burns once and was aimed at 230 km, with the record of an engine that ran on to 327 beside it: the paper saw an insertion beside the orbit. */
  it('does not refuse Vostok-1 as it is loaded from the list, since its flight arrives', () => {
    const s = watchMissionSettings('vostok1'), cfg = missionConfigFromState(s), site = siteById(s.siteId), spec = vehicleById(s.vehicleId), satellite = missionSatellite(s);
    const plan = planMission(cfg, site, spec);
    expect(marginalMission(spec, satellite, s.payloadMass, plan, s.orbit)).toBe(true);
    const verdict = missionVerdict({ spec, site, orbit: s.orbit, satellite, payloadMass: s.payloadMass, inclinationDeg: resolveTarget(s.orbit, site, s.launchTime).inclination * RAD,
      plan, insertion: probeInsertion(cfg), failureMode: s.failure.mode, siteReassigned: false });
    expect(verdict, verdict.text).toMatchObject({ level: 'warn', cause: 'margin' }); // its 4,725 kg are the whole of the rating
  });

  /** The plane is turned on the way there, which the least way (`orbitGap`) leaves out: the plan's burns have it, 4,884 m/s. */
  it('refuses Proton-M to geostationary orbit when what the check flight has left does not cover the burns', () => {
    const geo = (mass: number) => verdictFor('protonm', 'baikonur', 'geo', 'cubesats', mass).verdict;
    expect(geo(3100), geo(3100).text).toMatchObject({ level: 'warn' });
    expect(geo(3100).text).toContain('is unreachable from');
    expect(geo(3400), geo(3400).text).toMatchObject({ level: 'fail' });
    expect(geo(3400).text).toMatch(/4,?884/);
    expect(geo(3400).text).toContain('is unreachable from');
  });

  /** H-IIA's standard ascent leaves 319 m/s for a turn that costs 335; the ascent that Launch searches for leaves 605 and brings the same payload to 28.0 degrees. */
  it('does not refuse it where Launch looks for an ascent of the mission\'s own: H-IIA with 9.35 t to 28 degrees', () => {
    const orbit = circleAt(500, 28);
    expect(verdictFor('h2a202', 'tanegashima', orbit, 'cubesats', 9350).verdict).toMatchObject({ level: 'fail', cause: 'burnBudget' });
    const own = verdictFor('h2a202', 'tanegashima', orbit, 'cubesats', 9350, { designable: true }).verdict;
    expect(own, own.text).toMatchObject({ level: 'warn', cause: 'inclination', standardMisses: true });
    expect(own.text).toContain('does not end in this orbit with this payload');
    // 994 m/s short: the ascent that Launch finds misses too
    expect(verdictFor('ariane64', 'kourou', 'geo', 'cubesats', 11500, { designable: true }).verdict).toMatchObject({ level: 'fail', cause: 'burnBudget' });
  });

  /** The standard ascent leaves the whole turn to the kick stage, 433 m/s of burns where it has 238; the ascent that Launch searches for arrives with up to 245 kg (docs/VALIDATION.md §3). */
  it('does not refuse Electron a plane that an ascent of the mission\'s own turns toward on the way up', () => {
    const below = (inclination: number, mass: number, extra?: Partial<VerdictInput>) => verdictFor('electron', 'mahia', circleAt(500, inclination), 'cubesats', mass, extra).verdict;
    expect(below(36.1, 200)).toMatchObject({ level: 'fail', cause: 'burnBudget' });
    const own = below(36.1, 200, { designable: true });
    expect(own, own.text).toMatchObject({ level: 'warn', cause: 'inclination', standardMisses: true });
    expect(own.text).toContain('turns toward it on the way up');
    // 3.6 degrees at the most: of the way to 30 the last 5.5 are left, and the kick stage cannot turn 60 kg so far
    const far = below(30, 60, { designable: true });
    expect(far, far.text).toMatchObject({ level: 'fail', cause: 'burnBudget' });
    // and with such an ascent found the panel says the same of the plane
    const { site, spec, satellite, payloadMass, orbit, cfg } = missionOf('electron', 'mahia', circleAt(500, 36.1), 'cubesats', 200);
    const plan = planMission({ ...cfg, guidance: { ...cfg.guidance, design: { handoverQ: 500, planeDeg: 36.1 } } }, site, spec);
    const set = missionVerdict({ spec, site, orbit, satellite, payloadMass, inclinationDeg: 36.1, plan, failureMode: 'none', siteReassigned: false });
    expect(set, set.text).toMatchObject({ level: 'warn', cause: 'inclination' });
    expect(set.text).toContain('turns toward it on the way up');
  });

  it('offers the site that needs no turn beside a lighter payload: Soyuz-2.1b from Plesetsk to the station with 5.2 t', () => {
    const { plan, verdict } = verdictFor('soyuz21b', 'plesetsk', 'iss', 'cubesats', 5200);
    expect(verdict).toMatchObject({ level: 'fail', cause: 'burnBudget' });
    const buttons = (planCache: unknown): string[] => {
      const said: string[] = [];
      const panel = Object.assign(Object.create(SetupPanel.prototype), {
        state: { vehicleId: 'soyuz21b', siteId: 'plesetsk', orbit: orbitById('iss'), launchTime: LAUNCH_TIME }, planCache, tuneMessage: '', fixMessage: '', nextWindow: () => null,
        isValid: () => true, fixesEl: { replaceChildren: () => {}, append: () => {} }, el: (_tag: string, _cls: string, text: string) => { said.push(text); return { addEventListener: () => {} }; },
      }) as { updateFixes(v: unknown): void };
      panel.updateFixes(verdict);
      return said;
    };
    expect(buttons(plan)).toEqual([t('setup.fix.site', { site: siteName(siteById('baikonur')) }), t('setup.fix.payload')]);
    expect(buttons({ ...plan, inclinationReachable: true })).toEqual([t('setup.fix.payload')]);
  });

  it('says when a spacecraft has to finish on its own engine: it can miss', () => {
    // the comsat's 1.9 km/s could close what is missing (some 240 m/s), but at 490 N that is hours of burning, in passes, and it can miss
    const comsat = verdictFor('falconheavy', 'cape', 'leo', 'comsat', 32000, {}, true).verdict;
    expect(comsat, comsat.text).toMatchObject({ level: 'warn' });
    expect(comsat.text).toContain('own engine has to finish the way');
    // the second stage runs dry on the way up to GPS with 1.8 km/s to go, and the flight ends on 215 × 15 759 km
    const gps = verdictFor('falconheavy', 'cape', 'gps', 'comsat', 31900);
    expect(gps.insertion?.dvLeft).toBeGreaterThan(1000);
    expect(gps.verdict).toMatchObject({ level: 'warn', text: tFor('en', 'setup.verdict.ownEngine') });
    // with 14 t it brings the comsat there itself
    expect(verdictFor('falconheavy', 'cape', 'gps', 'comsat', 14000).verdict.level).toBe('ok');
  });

  it('says what is left for the way where it is too little, and of a searched ascent only that the standard one misses', () => {
    // 400 kg over what Falcon 9's standard ascent brings to the station: tight, and what is left is said too
    const f9 = verdictFor('falcon9', 'cape', 'iss', 'cubesats', 22800).verdict;
    expect(f9.text).toMatch(/has 78 m\/s left, and this orbit is at least 131 m\/s away.* Tight margin/);
    // short on paper too, and the second stage cannot make it up: the flight ends on 179 × 407 km
    const station = verdictFor('falconheavy', 'cape', 'iss', 'cubesats', 56800);
    expect(station.plan.ascentMargin).toBeLessThan(150);
    expect(station.verdict.text).toMatch(/has \d+ m\/s left, and this orbit is at least \d+ m\/s away/);
    // where Launch looks for the mission's own ascent, which does bring it there, only the standard one misses
    const own = verdictFor('falcon9', 'cape', 'iss', 'cubesats', 22800, { designable: true }).verdict;
    expect(own).toMatchObject({ level: 'warn', standardMisses: true });
    expect(own.text).toMatch(/The standard ascent of Falcon 9 Block 5 does not end in this orbit with this payload.* Tight margin/);
    expect(f9.standardMisses).toBeUndefined();
    const vegac = verdictFor('vegac', 'kourou', 'polar', 'cubesats', 2970, { designable: true }).verdict;
    expect(vegac).toMatchObject({ level: 'warn', standardMisses: true });
  });

  it('keeps for the way what a flight spends over the least of it', () => {
    // Briz-M with 40 m/s over the least way to GPS: it runs dry on 19 572 × 20 092 km, under the band
    const thin = verdictFor('angaraa5', 'vostochny', 'gps', 'cubesats', 5880);
    const over = thin.insertion!.dvLeft - orbitGap(thin.insertion!, thin.plan.target);
    expect(over).toBeGreaterThan(0);
    expect(over).toBeLessThan(100);
    expect(thin.verdict.level, thin.verdict.text).toBe('warn');
    expect(verdictFor('angaraa5', 'vostochny', 'gps', 'cubesats', 5600).verdict.level).toBe('ok');
  });

  it('does not refuse a stack that burns once and does without part of the reserve: Long March 2D', () => {
    const orbit: OrbitSpec = { ...orbitById('leo'), id: 'custom', perigee: 200e3, apogee: 200e3, inclination: 63, raanMode: 'free' };
    const { plan, insertion, verdict } = verdictFor('longmarch2d', 'taiyuan', orbit, 'cubesats', 3208);
    expect(plan.ascentMargin).toBeGreaterThan(0);
    expect(plan.ascentMargin).toBeLessThan(150);
    expect(insertion?.onTarget).toBe(true);
    expect(verdict.level, verdict.text).toBe('warn');
    expect(verdict.text).toContain('less than the reserve the plan asks for');
  });

  it('works out the least way from the orbit the probe reached to the target', () => {
    const probe = { reachesOrbit: true, tInsertion: 500, bestPerigee: 200e3, apoapsis: 500e3, endedWith: '', dvLeft: 0, onTarget: null };
    const to = (perigee: number, apogee: number) => orbitGap(probe, { ...verdictFor('falcon9', 'cape', 'leo', 'cubesats', 5000).plan.target, perigee, apogee });
    // one burn at the apogee, from 200 to 490 km, where the band of the 500 km circle begins
    const v = (at: number, other: number) => Math.sqrt(3.986004418e14 * (2 / at - 2 / (at + other)));
    expect(to(500e3, 500e3)).toBeCloseTo(v(6878137, 6868137) - v(6878137, 6578137), 6);
    expect(to(500e3, 500e3)).toBeCloseTo(82.57, 1);
    // inside the target's bands already: nothing to do
    expect(to(200e3, 500e3)).toBe(0);
  });

  it('leaves the app default and the accepted fleet rows alone', () => {
    // The default mission is tight (7 150 of 7 430 kg) and nothing else.
    const dflt = verdictFor('soyuz21a', 'baikonur', 'iss', 'crew');
    expect(dflt.verdict.level).toBe('warn');
    expect(dflt.verdict.text).toContain('Tight margin');
    // A flagship accepted row is not a capability failure.
    for (const [v, s, o, m] of [['falcon9', 'cape', 'iss', 7800], ['electron', 'mahia', 'sso', 100]] as const) {
      const { verdict } = verdictFor(v, s, o, 'cubesats', m);
      expect(verdict.level, `${v}/${o}: ${verdict.text}`).not.toBe('fail');
    }
  });
});
