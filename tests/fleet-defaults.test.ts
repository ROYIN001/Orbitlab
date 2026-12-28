/**
 * Fleet acceptance: every launcher must reach its reference orbits with the
 * DEFAULT guidance plus its own `guidanceDefaults` — no auto-tuning.
 *
 * Each vehicle flies from the first site it lists to
 *   - 'leo'  (500 km circular at the site's minimum inclination),
 *   - 'iss'  (420 km, 51.64°) when the site's range-safety minimum allows it,
 *   - 'sso'  (600 km, ~97.8°),
 *   - 'gto'  (250 × 35 786 km) for vehicles with a published GTO capability,
 * at 25 %, 50 % and 90 % of the reference payload for that orbit.
 *
 * The payload is the inert CubeSat dispenser, so nothing but the launcher's own
 * stages contributes: a spacecraft with an apogee engine would hide guidance
 * problems behind its own propulsion. The one mission flown with a live
 * spacecraft is the application's own default (Soyuz-2.1a + crew ship → ISS),
 * which has its own test at the bottom of this file.
 *
 * Combinations the model does not fly are listed in one of four tables in
 * `tests/fleet-harness.ts` — with the matrix they exclude, and where
 * `tests/panel-verdict.test.ts` can read them too, so that "the pre-flight
 * verdict never promises a row this suite excludes" can be checked against the
 * real lists instead of a copy of them. Every entry carries the *measured*
 * outcome. The tables are not interchangeable — which one a case lands in
 * follows a rule that can be checked against the flight, not from an opinion
 * about the vehicle:
 *
 *   1. `SITE_GEOMETRY` — the launch is not flyable from that site at all: the
 *      azimuth the orbit needs lies outside the site's range-safety window.
 *      Generated from the site data itself, so it cannot drift.
 *   2. `BEYOND_CAPABILITY` — the flight ends with the tanks empty, or the ideal
 *      delta-v of the stages that have to fly the ascent is below what the
 *      MISSION's orbit costs (perigee speed + `ASCENT_LOSS_ALLOWANCE` − the
 *      Earth-rotation credit + `ASCENT_MARGIN_REQUIRED` — the same test
 *      `planMission` itself uses, reported on the plan as `ascentMargin`).
 *
 *      That rule is now ENFORCED, not just stated: `every BEYOND_CAPABILITY
 *      entry satisfies the rule it is filed under` flies each key and fails if
 *      it is neither out of propellant nor short of margin. The rule was
 *      written down before this wave and four rows in the table broke it —
 *      `vulcan/leo/90`, `vulcan/iss/90`, `ariane64/iss/90` and `pslvxl/iss/90`
 *      all end destroyed with 1.0–2.9 km/s aboard and +188 to +1 865 m/s of
 *      margin, an order of magnitude over the threshold. Two of them had been
 *      MOVED here out of `KNOWN_GUIDANCE_FAILURES` by the previous wave, which
 *      is what let that wave report "six defects closed" when it had closed
 *      four (review follow-up). All four went back below, and have since been
 *      fixed in the guidance: all of them fly.
 *
 *      Several genuine entries end in a break-up rather than an empty tank, and
 *      that is the classification working, not failing: an underpowered stack
 *      flying a closed-loop ascent flattens, sinks back into dense air and
 *      passes its max-Q placard. The model throttles back on that placard
 *      (`loadReliefThrottle`, the load relief every real launcher has), which
 *      is what a vehicle does about it; it does not turn a delta-v shortfall
 *      into performance. The discriminator is the margin, not the event that
 *      ends the flight — which is exactly why the margin, and not the event,
 *      is what the enforcing test looks at.
 *   3. `ARCHITECTURE` — propellant is left and the orbit is reachable, but
 *      nothing in the stack can use it: no restart, no kick stage, no
 *      propulsion on the payload.
 *   4. `KNOWN_GUIDANCE_FAILURES` — everything else: the vehicle had both the
 *      delta-v and a way to spend it, and the guidance still lost or missed the
 *      orbit. These are defects, and `known guidance failures still fail`
 *      asserts they are all still broken so the list cannot rot. It is EMPTY:
 *      the table's own comment records the last four (five, once Kourou's
 *      sun-synchronous plane joined the matrix) and what closed them.
 *
 * `DESIGNED_ASCENTS` is not an exclusion: nine rows the vehicles' own guidance
 * missed on the vehicle data of plan S20-LV, until the ascent plan of December
 * 2026. They are accepted rows again, and are flown on the ascent the app
 * searches for before the launch as well.
 *
 * See `docs/PHYSICS.md`, "Fleet acceptance and reference payloads", for the
 * numbers behind the classification.
 */
import { describe, it, expect } from 'vitest';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { VEHICLES, vehicleById } from '../src/data/vehicles';
import { Simulation } from '../src/physics/simulation';
import { DEFAULT_GUIDANCE, DEFAULT_FAILURE } from '../src/physics/defaults';
import {
  azimuthAllowedFor, azimuthInWindow, planMission, resolveTarget, ASCENT_MARGIN_REQUIRED, DIRECT_INSERTION_CEILING,
  ORBIT_INSERTION_FLOOR, kickStageSink, launchWindows,
} from '../src/physics/mission';
import { probeInsertion } from '../src/physics/autotune';
import { physicalApsides, type PhysicalApsides } from '../src/physics/rigid/orbit-prediction';
import { LIQUID_TAILOFF_S, TAILOFF_SPAN } from '../src/physics/vehicle';
import type { MissionConfig } from '../src/types';
import { BUILTIN_LESSONS } from '../src/lessons/catalog';
import { lessonConfig } from '../src/lessons/config';
import type { MissionState } from '../src/config/mission-file';
import { RAD, DEG, R_EARTH, MU_EARTH } from '../src/physics/constants';
import {
  LAUNCH_TIME, allCases, caseKey, flyCase, acceptanceFailures, insertionTime, insertionLimit,
  achievedElements, fleetCases, TANKS_EMPTY_DV,
  SITE_GEOMETRY, BEYOND_CAPABILITY, KNOWN_GUIDANCE_FAILURES, DESIGNED_ASCENTS, EXCLUDED,
} from './fleet-harness';


/**
 * Vehicles whose every matrix row is excluded, and the real mission that is
 * flown instead. All are single-shot stacks: no restartable stage anywhere, so
 * the orbit the ascent cuts off in is the final one, and the matrix's
 * 420-600 km circular presets flown with an INERT payload are not missions they
 * have. Flown with the payload class they really launch — a spacecraft with its
 * own propulsion — Soyuz-2.1a and Long March 2D complete, and so do the two
 * historical lesson flights. Angara-A5 without its upper stage has no real mission
 * yet; it flies the orbit it is rated for.
 */
interface DedicatedMission {
  name: string;
  fly: () => Simulation;
}

const DEDICATED_MISSIONS: Record<string, DedicatedMission> = {
  soyuz21a: {
    name: 'default mission › soyuz21a + crew ship reaches the ISS orbit from baikonur',
    fly: () => flySoyuzDefaultMission(),
  },
  longmarch2d: {
    name: 'real missions › Long March 2D delivers a sun-synchronous remote-sensing satellite from Jiuquan',
    fly: () => flyLongMarch2D(650),
  },
  // C01: the two R-7s fly the missions they flew, as lessons 5.3 and 5.4 set them
  // up and solve them (tests/lessons-history.test.ts)
  sputnik8k71ps: {
    name: 'track 5, historical missions › 5.3 Sputnik-1',
    fly: () => flyLesson('adv-history', (s) => { s.payloadMass = 83.6; }),
  },
  vostok8k72k: {
    name: 'track 5, historical missions › 5.4 Vostok-1',
    fly: () => flyLesson('adv-vostok', (s) => { s.orbit = { ...s.orbit, apogee: 327e3 }; }),
  },
  angaraa5leo: {
    name: 'Angara-A5 without an upper stage (tests/angara-a5-three-stages.test.ts) › 22 t to 200 km at 63° from Plesetsk',
    fly: () => flyCircular('angaraa5leo', 'plesetsk', 22000, 200, 63),
  },
};

/** A built-in lesson's mission, with the student's edits, flown to its end. */
function flyLesson(id: string, edit: (s: MissionState) => void): Simulation {
  const l = BUILTIN_LESSONS.find((x) => x.id === id)!;
  const sim = new Simulation(lessonConfig(l.mission, edit), { headless: true });
  let guard = 0;
  while (!sim.done && sim.state.t < 4000 && guard++ < 400000) sim.step(sim.suggestedDt());
  return sim;
}


describe('fleet acceptance with default guidance', () => {
  for (const c of fleetCases()) {
    it(`${c.vehicle} → ${c.orbit} with ${c.percent} % payload (${c.mass} kg) from ${c.site}`, () => {
      const sim = flyCase(c);
      const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
      const failures = acceptanceFailures(sim, c);
      expect(failures, `${failures.join('; ')} (${log})`).toEqual([]);
    }, 60000);
  }
});

describe('the rows of the designed ascents', () => {
  const byKey = new Map(allCases().map((c) => [caseKey(c), c]));
  it.each(Object.entries(DESIGNED_ASCENTS))('%s: the ascent designed for it reaches the orbit', (key, design) => {
    const c = byKey.get(key)!;
    const sim = flyCase(c, undefined, undefined, undefined, design);
    expect(acceptanceFailures(sim, c), sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ')).toEqual([]);
  }, 60000);
});

describe('excluded combinations', () => {
  it('every exclusion key names a real case', () => {
    const keys = new Set(allCases().map(caseKey));
    for (const k of Object.keys(EXCLUDED)) expect(keys, `${k} is not a fleet case`).toContain(k);
  });

  it('the vehicles that fly the sun-synchronous preset are the ones range safety and capability both allow', () => {
    // The flown set is an *intersection*, not a range-safety statement on its
    // own: a vehicle appears here only if (a) its first site's azimuth window
    // contains the retrograde launch, directly or with a dogleg — Plesetsk
    // (330–90°), Vostochny (340–95°), Vandenberg (140–210°), Mahia and Jiuquan
    // (90–200°) and Taiyuan (144–200°) directly, Kourou (350–94°) and
    // Tanegashima (90–190°) with a 1.2° and 1.9° dogleg (Sriharikota's window
    // stops 11° short, beyond the 5° a dogleg turns here) — and (b) at least one
    // of its three `sso` rows survives the
    // capability and architecture tables. Electron keeps all three (its rows
    // are graded against its own 200 kg sun-synchronous rating), and so do
    // Vega-C, H-IIA, H3 and Ariane 64. Angara-A5 (with its Briz-M and without)
    // and Long March 2D pass the range-safety half, from Plesetsk and Jiuquan,
    // and are absent only because of (b): all three of their `sso` rows are
    // excluded above, Angara's with the Briz-M for delta-v (they are graded
    // against 24.5 t to 200 km, without the Briz-M on top), Long March 2D's
    // architecturally — it has no restart — and those of the three Angara stages for both.
    const flown = new Set(fleetCases().filter((c) => c.orbit === 'sso').map((c) => c.vehicle));
    expect([...flown].sort()).toEqual(['ariane64', 'electron', 'h2a202', 'h3', 'vegac']);
    expect(azimuthAllowedFor(siteById('jiuquan'), resolveTarget(orbitById('sso'), siteById('jiuquan'), LAUNCH_TIME).inclination))
      .toBe(true);
    expect(SITE_GEOMETRY['longmarch2d/sso/25']).toBeUndefined();
  });

  // Every excluded vehicle is still flown, and reaches the orbit of its own mission.
  it('flies every excluded vehicle on the mission it has', () => {
    const flownVehicles = new Set(fleetCases().map((c) => c.vehicle));
    const fully = VEHICLES.map((v) => v.id).filter((id) => !flownVehicles.has(id));
    expect(fully.sort(), 'every vehicle here needs an entry in DEDICATED_MISSIONS')
      .toEqual(Object.keys(DEDICATED_MISSIONS).sort());
    for (const id of fully) {
      const sim = DEDICATED_MISSIONS[id].fly();
      const keys = sim.events.map((e) => e.key);
      const log = `${id} (${DEDICATED_MISSIONS[id].name}): ` + sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
      for (const k of [
        'evt.impact', 'evt.vehicleLost', 'evt.structuralFailure', 'evt.rangeSafety',
      ]) expect(keys, log).not.toContain(k);
      expect(sim.state.status, log).toBe('orbit');
      expect(keys, log).not.toContain('evt.offTargetOrbit');
      expect(keys, log).not.toContain('evt.insufficientDv');
      expect(keys, log).toContain('evt.targetOrbit');
    }
  }, 120000);

  /**
   * The classification rule, enforced instead of stated.
   *
   * `BEYOND_CAPABILITY` claims something checkable about every key it holds:
   * either the flight ends out of propellant, or the stages that have to fly
   * the ascent never had the ideal delta-v for the mission's orbit. Until this
   * wave nothing checked it, and four rows broke it — two of them because they
   * were moved here out of `KNOWN_GUIDANCE_FAILURES` rather than fixed, which
   * is how a "six defects closed" headline was written for a wave that closed
   * four (review follow-up).
   *
   * Both halves of the rule come from the library, not from a number typed
   * here: `MissionPlan.ascentMargin` is computed by `planMission` with the
   * shipped `ASCENT_LOSS_ALLOWANCE`, and `ASCENT_MARGIN_REQUIRED` is the same
   * threshold the planner uses to decide what to aim at. A row that satisfies
   * neither half is not a statement about the vehicle, and it belongs in
   * `KNOWN_GUIDANCE_FAILURES`.
   */
  it('every BEYOND_CAPABILITY entry satisfies the rule it is filed under', () => {
    const byKey = new Map(allCases().map((c) => [caseKey(c), c]));
    const wrong: string[] = [];
    for (const k of Object.keys(BEYOND_CAPABILITY)) {
      const c = byKey.get(k)!;
      const sim = flyCase(c);
      const dvLeft = sim.vehicle.deltaVRemaining();
      const margin = sim.plan.ascentMargin;
      if (dvLeft < TANKS_EMPTY_DV || margin < ASCENT_MARGIN_REQUIRED) continue;
      wrong.push(`${k}: ${Math.round(dvLeft)} m/s still aboard AND +${Math.round(margin)} m/s of ascent margin`
        + ` (${sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ')})`);
    }
    expect(wrong, 'neither out of propellant nor short of delta-v — these are guidance defects, '
      + `not capability limits, and belong in KNOWN_GUIDANCE_FAILURES:\n${wrong.join('\n')}`).toEqual([]);
  }, 300000);

  // The to-do list must stay a to-do list: if one of these starts working, the
  // entry belongs in the acceptance set, not in a table of defects.
  it('known guidance failures still fail', () => {
    const byKey = new Map(allCases().map((c) => [caseKey(c), c]));
    const fixed: string[] = [];
    for (const k of Object.keys(KNOWN_GUIDANCE_FAILURES)) {
      const c = byKey.get(k)!;
      if (acceptanceFailures(flyCase(c), c).length === 0) fixed.push(k);
    }
    expect(fixed, `these now meet the acceptance criteria — move them out of KNOWN_GUIDANCE_FAILURES: ${fixed.join(', ')}`)
      .toEqual([]);
  }, 120000);

  /**
   * A retrograde apsis trim has to actually move the apsis.
   *
   * The acceptance matrix already covers these three rows, but it covers them
   * by their end state, and the defect this guards against has a distinctive
   * SHAPE: a burn that ignites and reports `evt.burnComplete` within a second or
   * two, leaving the apsis where it was, followed by the same burn again one
   * revolution later. That can come back without the final orbit changing (the
   * flight would just take four hours to give up), so it is asserted directly.
   */
  it('a retrograde apsis trim moves the apsis it was aimed at', () => {
    const byKey = new Map(allCases().map((c) => [caseKey(c), c]));
    // The orbit each burn leaves, read once the engine's tail-off is over (the three stages that reach orbit
    // here, two Centaurs and the LE-5B's, are liquid; the H-IIA's trims three seconds after its cut-off).
    const settle = TAILOFF_SPAN * LIQUID_TAILOFF_S;
    const ends = ['evt.parkingOrbit', 'evt.burnComplete'];
    for (const key of ['atlasv551/iss/50', 'vulcan/iss/50', 'h2a202/iss/90']) {
      const c = byKey.get(key)!;
      const waiting: { key: string; t: number }[] = [];
      const read: { key: string; t: number; apsides: PhysicalApsides | null }[] = [];
      let seen = 0;
      const watch = (s: Simulation) => {
        for (; seen < s.events.length; seen++) {
          const e = s.events[seen];
          if (ends.includes(e.key)) waiting.push({ key: e.key, t: e.t });
          // no engine may light before the orbit the last burn left has been read
          if (e.key === 'evt.ignition' && waiting.length) read.push({ key: 'an ignition before the orbit was read', t: e.t, apsides: null });
        }
        while (waiting.length && s.state.t >= waiting[0].t + settle) {
          read.push({ ...waiting.shift()!, apsides: physicalApsides(s.earth, { r: s.state.r, v: s.state.v }, s.state.t) });
        }
      };
      const sim = flyCase(c, undefined, undefined, watch);
      const log = `${key}: ` + sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
      expect(acceptanceFailures(sim, c), log).toEqual([]);
      // the last burn ends the mission inside its own tail-off: the flight is coasted on to read it
      for (let guard = 0; waiting.length && guard < 1000; guard++) { sim.step(sim.suggestedDt()); watch(sim); }
      // Every completed burn has to leave the orbit measurably closer to the
      // target than the one before it. A burn's DURATION is not the test — the
      // H-IIA's final trim is a legitimate 0.4 s and moves the apogee 14 km —
      // the test is whether the apsis moved.
      //
      // The orbit a burn leaves is read on its physical apsides, the lowest and
      // highest altitude of the next revolution in the flight's field, which is
      // what every flight is judged on from plan S20-WL's group (c) ("11 ก"). This
      // read each event's conic, the osculating ellipse of the cut-off's instant
      // (`params.ap`/`pe`), which a point-mass orbit no longer keeps: on the
      // parked re-baseline (126efba9, instr-NOTES.md) H-IIA's last trim moved the
      // conic from 412 × 422 to 412 × 430 km, a residual of 10 → 18 km, on an
      // orbit whose physical apsides it brought from 409.3 × 412.9 to
      // 411.9 × 420.1 km, a residual of 17.8 → 8.2 km. Read at the event itself
      // the engine is still tailing off (b3 read 410.7 × 415.8 there). The same quantity on the physical apsides, the same bounds: the owner's answer "3.ก" of 2026-10-18.
      expect(read.map((x) => x.key), log).toEqual(sim.events.filter((e) => ends.includes(e.key)).map((e) => e.key));
      const target = resolveTarget(orbitById(c.orbit), siteById(c.site), LAUNCH_TIME);
      const residual = (a: PhysicalApsides | null): number => a === null ? Infinity
        : Math.abs(a.apoapsisAlt - target.apogee) + Math.abs(a.periapsisAlt - target.perigee);
      expect(read[0].key, log).toBe('evt.parkingOrbit');
      let prev = residual(read[0].apsides);
      for (const [i, x] of read.slice(1).entries()) {
        const now = residual(x.apsides);
        expect(prev - now, `burn ${i} left the residual at ${(now / 1e3).toFixed(1)} km — ${log}`)
          .toBeGreaterThan(1e3);
        prev = now;
      }
      // ...and the whole mission fits inside a few revolutions, not the
      // 3.9-4.4 hours of hung coast the defect produced.
      expect(sim.state.t, log).toBeLessThan(10000);
    }
  }, 120000);

  /**
   * The insertion floor, over the whole matrix.
   *
   * The defect this guards against is not a bad orbit, it is a *lie about the
   * timeline*: Proton-M/Briz-M with the 7.15 t crew ship reported SECO at
   * T+570 s, "coasting to apoapsis", and then broke up at 46 kPa at T+1238 s —
   * 668 s of the user watching a flight that had already failed, ending in a
   * structural failure the vehicle had no business reaching. A break-up during
   * an ascent that is visibly sagging is an honest end for an underpowered
   * stack and several `BEYOND_CAPABILITY` rows have one; a break-up AFTER the
   * flight has announced that it is in an orbit is not, and no amount of
   * capability shortfall makes it one.
   *
   * So the rule is ordering, not outcome, and it is asserted over every row in
   * the matrix — accepted and excluded alike, because the excluded rows are
   * where the break-ups live.
   */
  it('no flight breaks up after it has reported an insertion', () => {
    const bad: string[] = [];
    for (const c of allCases()) {
      const key = caseKey(c);
      if (SITE_GEOMETRY[key]) continue;
      const sim = flyCase(c);
      const first = (k: string): number => sim.events.find((e) => e.key === k)?.t ?? Infinity;
      const insertion = Math.min(first('evt.seco'), first('evt.parkingOrbit'));
      const breakUp = first('evt.structuralFailure');
      // A break-up during an ascent that never announced an insertion is the
      // honest end of an underpowered stack and several excluded rows have one.
      if (!isFinite(breakUp) || !isFinite(insertion) || breakUp < insertion) continue;
      bad.push(`${key}: ${sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ')}`);
    }
    expect(bad, `a structural failure after evt.seco / evt.parkingOrbit: ${bad.join(' | ')}`).toEqual([]);
  }, 900000); // up to 238 s on CI

  /**
   * ...and nothing under the floor is reported as a parking orbit.
   *
   * The quieter half of the same defect. With 1.4 t less payload the Proton
   * flight above did not break up — it announced "parking orbit 94 × 94 km" and
   * flew a 43-minute transfer with a 94 km perigee to a perfectly good 498 km
   * orbit. The mission succeeded and the report of it was false.
   */
  it('no flight reports a parking orbit below the insertion floor', () => {
    const bad: string[] = [];
    for (const c of allCases()) {
      const key = caseKey(c);
      if (SITE_GEOMETRY[key]) continue;
      const sim = flyCase(c);
      for (const e of sim.events) {
        if (e.key !== 'evt.parkingOrbit') continue;
        const pe = Number(e.params!.pe) * 1e3;
        if (pe < ORBIT_INSERTION_FLOOR - 5e3) bad.push(`${key}: parking orbit at ${Math.round(pe / 1e3)} km (T+${Math.round(e.t)} s)`);
      }
    }
    expect(bad, `reported as a parking orbit below ${ORBIT_INSERTION_FLOOR / 1e3} km: ${bad.join(' | ')}`).toEqual([]);
  }, 900000); // up to 257 s on CI

  it('no more than a twentieth of the fleet matrix is a guidance defect', () => {
    // A ratchet, not a target: the wave that fixes these lowers the number.
    const total = allCases().length - Object.keys(SITE_GEOMETRY).length;
    expect(Object.keys(KNOWN_GUIDANCE_FAILURES).length / total).toBeLessThanOrEqual(0.05);
  });
});

// ---------------------------------------------------------------------------
// The application's own default mission
// ---------------------------------------------------------------------------

/**
 * What the setup panel offers when the page is opened: Soyuz-2.1a with the
 * 7.15 t crew ship from Baikonur to the ISS. It is flown with the *unresolved*
 * library guidance, exactly as `SetupPanel.getConfig()` hands it over, so this
 * also pins the vehicle-default merge inside `Simulation`.
 *
 * The launcher's own job is the low parking orbit a crewed R-7 really flies
 * (200 × 242 km above the surface in the published profile); the crew ship's own
 * propulsion raises that to the station altitude.
 */
function flySoyuzDefaultMission(): Simulation {
  const cfg: MissionConfig = {
    vehicleId: 'soyuz21a', satelliteId: 'crew', siteId: 'baikonur', orbit: orbitById('iss'),
    launchTime: launchWindows(orbitById('iss'), siteById('baikonur'), LAUNCH_TIME, 1)[0].time,
    guidance: { ...DEFAULT_GUIDANCE },
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 7150,
  };
  const sim = new Simulation(cfg, { headless: true });
  let guard = 0;
  while (!sim.done && sim.state.t < 6 * 3600 && guard++ < 400000) sim.step(sim.suggestedDt());
  return sim;
}

/**
 * Proton-M / Briz-M with the application's own default satellite.
 *
 * The reported defect this section exists for: Proton-M / Briz-M + the 7.15 t
 * crew ship from Baikonur to the ISS, default guidance, no auto-tune. The
 * pre-flight verdict was amber — "the ascent stages are 393 m/s short of this
 * orbit: the upper stage has to make up the difference" — the flight reported
 * SECO at T+570 s and a coast to apoapsis, and then broke up at T+1238 s on the
 * max-Q placard at 46 kPa, 668 s later, with 3.6 km/s still in the Briz-M.
 *
 * The three Proton stages carry a 22.17 t Briz-M as well as the payload and
 * leave it hundreds of m/s short of orbit, and 19.6 kN takes minutes to close
 * that while the stack falls (`kickStageSink`). On the law before the ascent plan
 * (docs/PHYSICS.md §5.1) the third stage handed it over level, and 7.15 t was
 * beyond the stack. The plan flies the Briz-M's own burn, so the third stage hands
 * it a climbing arc: 7.15 t reaches the station's orbit, and so does 9 t. The
 * limit is measured from both sides, and past it the flight must still end
 * honestly instead of being destroyed.
 */
describe('Proton-M / Briz-M with the crew ship', () => {
  const protonCrew = (mass: number): MissionConfig => ({
    vehicleId: 'protonm', satelliteId: 'crew', siteId: 'baikonur', orbit: orbitById('iss'),
    launchTime: launchWindows(orbitById('iss'), siteById('baikonur'), LAUNCH_TIME, 1)[0].time,
    guidance: { ...DEFAULT_GUIDANCE },
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: mass,
  });

  /** The flight, and the state the third stage left the Briz-M in. */
  function fly(mass: number): { sim: Simulation; handed: { alt: number; vh: number; vz: number } } {
    const sim = new Simulation(protonCrew(mass), { headless: true });
    let handed: { alt: number; vh: number; vz: number } | undefined, guard = 0;
    while (!sim.done && sim.state.t < 6 * 3600 && guard++ < 400000) {
      sim.step(sim.suggestedDt());
      if (!handed && sim.events.filter((e) => e.key === 'evt.stageSep').length === 3) {
        handed = { alt: sim.state.altitude, vz: sim.state.vz, vh: Math.sqrt(Math.max(0, sim.state.speed ** 2 - sim.state.vz ** 2)) };
      }
    }
    return { sim, handed: handed! };
  }

  it('is beyond the stack at 10 t, and ends saying so instead of breaking up', () => {
    const { sim, handed } = fly(10000);
    const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
    const keys = sim.events.map((e) => e.key);

    // The measured reason it is excluded, read off the plan rather than quoted.
    expect(sim.plan.ascentMargin, log).toBeLessThan(ASCENT_MARGIN_REQUIRED);
    expect(sim.plan.weakFinalStage).toBe(true);
    expect(sim.plan.ascentMakeUp, log).toBeGreaterThan(300);
    // ...and the term the delta-v budget alone cannot see, measured off the flight: the Briz-M sinks further closing
    // the shortfall than the arc it was handed can give it, down to the insertion floor.
    const r = R_EARTH + handed.alt, g = MU_EARTH / (r * r), shortfall = Math.sqrt(MU_EARTH / r) - handed.vh;
    const sink = kickStageSink(shortfall, Math.sqrt(MU_EARTH / r), sim.plan.kickStageAccel, g);
    expect(handed.vz, log).toBeGreaterThan(0);
    expect(shortfall, log).toBeGreaterThan(600);
    expect(sink, `sink ${Math.round(sink / 1e3)} km for ${Math.round(shortfall)} m/s at ${sim.plan.kickStageAccel.toFixed(2)} m/s² — ${log}`)
      .toBeGreaterThan(handed.alt + handed.vz ** 2 / (2 * g) - ORBIT_INSERTION_FLOOR);

    // The outcome is honest: no break-up, no impact, and the flight says what
    // happened rather than stopping at a reported insertion.
    expect(keys, log).not.toContain('evt.structuralFailure');
    expect(keys, log).not.toContain('evt.vehicleLost');
    expect(keys, log).toContain('evt.insertionAbandoned');
    expect(sim.state.status, log).toBe('failed');
    expect(sim.state.note, log).toBe('suborbital');
    // It gave up where the floor says to — the first measurable air — and not
    // at 45 km in 46 kPa against a 40 kPa placard, which is where it used to
    // end. The dynamic pressure at the moment it stops is a fortieth of the
    // placard and the stack is still above 70 km.
    const gaveUp = sim.events.find((e) => e.key === 'evt.insertionAbandoned')!;
    expect(Number(gaveUp.params!.alt), log).toBeGreaterThan(60);
    expect(sim.state.q, log).toBeLessThan(0.2 * sim.vehicleSpec.maxQ);

    // And the headless probe the pre-flight verdict uses agrees with the
    // flight, which is what makes the verdict red instead of amber.
    expect(probeInsertion(protonCrew(10000)).reachesOrbit, log).toBe(false);
  }, 60000);

  /**
   * The payloads either side of the old limit. 5.75 t is the fleet matrix's own
   * `protonm/iss/25` row with a live spacecraft instead of the dispenser.
   */
  it.each([5750, 7150])('flies %i kg to the orbit, and not through a 94 km perigee', (mass) => {
    const { sim } = fly(mass);
    const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
    expect(sim.events.map((e) => e.key), log).toContain('evt.targetOrbit');
    const el = achievedElements(sim);
    expect(el.periapsisAlt / 1e3, log).toBeGreaterThan(410);
    expect(el.apoapsisAlt / 1e3, log).toBeLessThan(430);
    // The climbing hand-off to the Briz-M is what moved this: the insertion used
    // to bottom out at 93.9 km and be announced as a parking orbit there.
    expect(probeInsertion(protonCrew(mass)).reachesOrbit, log).toBe(true);
    const park = sim.events.find((e) => e.key === 'evt.parkingOrbit');
    if (park) expect(Number(park.params!.pe) * 1e3, log).toBeGreaterThanOrEqual(ORBIT_INSERTION_FLOOR - 5e3);
  }, 60000);
});

describe('default mission', () => {
  it('soyuz21a + crew ship reaches the ISS orbit from baikonur', () => {
    const sim = flySoyuzDefaultMission();
    const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
    const keys = sim.events.map((e) => e.key);
    expect(keys, log).toContain('evt.parkingOrbit');
    expect(keys, log).toContain('evt.targetOrbit');
    expect(sim.state.status, log).toBe('orbit');
    // On the physical apsides, as the flight is judged from plan S20-WL's group (c) ("11 ก"): the osculating
    // ellipse of the last instant read 404.3 × 427.2 km on the parked re-baseline (perigee 15.7 km off), the
    // physical apsides 412.6 × 427.2 km (instr-NOTES.md). The same quantity on the physical apsides, the same bounds: the owner's answer "3.ก" of 2026-10-18; the inclination is the conic's.
    const el = achievedElements(sim);
    expect(Math.abs(el.periapsisAlt - 420e3), `perigee ${Math.round(el.periapsisAlt / 1e3)} km`).toBeLessThanOrEqual(10e3);
    expect(Math.abs(el.apoapsisAlt - 420e3), `apogee ${Math.round(el.apoapsisAlt / 1e3)} km`).toBeLessThanOrEqual(10e3);
    expect(Math.abs(el.i * RAD - 51.64)).toBeLessThanOrEqual(0.3);
    // The launcher's own job is the Soyuz MS insertion, 200 ± 2 × 242 ± 5 km above
    // the surface (Roscosmos), 187 × 229 km as these elements are measured, on the
    // published clock — not an ellipse with a decaying perigee that the spacecraft
    // has to rescue. It was 200 km circular until 2026-10-01.
    const park = sim.events.find((e) => e.key === 'evt.parkingOrbit')!;
    expect(Number(park.params!.pe), log).toBeGreaterThanOrEqual(182);
    expect(Number(park.params!.pe), log).toBeLessThanOrEqual(192);
    expect(Number(park.params!.ap), log).toBeGreaterThanOrEqual(222);
    expect(Number(park.params!.ap), log).toBeLessThanOrEqual(237);
    expect(insertionTime(sim), log).toBeGreaterThan(500);
    expect(insertionTime(sim), log).toBeLessThan(570);
  }, 60000);

  it('the insertion clock limit is derived from the upper stage, not the stage count', () => {
    // Regression guard for the acceptance criteria themselves: a four-stage
    // stack whose orbit is made by a 19.6 kN kick stage gets the kick stage's
    // clock (1900 s), not a blanket exemption and not a Merlin Vacuum's 900 s.
    const proton = VEHICLES.find((v) => v.id === 'protonm')!;
    const falcon = VEHICLES.find((v) => v.id === 'falcon9')!;
    expect(insertionLimit(proton, 5750)).toBe(1900);
    expect(insertionLimit(falcon, 5700)).toBe(900);
  });
});

// ---------------------------------------------------------------------------
// Real missions for the single-shot stacks
// ---------------------------------------------------------------------------

/**
 * Long March 2D's real mission, and the reason it is in the fleet at all.
 *
 * CZ-2D is two hypergolic stages with no restart: the second stage fires once
 * and the orbit it cuts off in is the orbit the payload is released into. The
 * acceptance matrix flies an INERT dispenser into 420-600 km circular orbits,
 * which such a stack cannot make (see the `ARCHITECTURE` table above for the
 * exclusion and the 360-flight grid behind it) — but that is not the mission
 * the vehicle has. China's workhorse for sun-synchronous remote sensing
 * launches spacecraft that carry their own propulsion, and flown that way the
 * mission completes: the launcher puts the spacecraft on a 198 x 601-606 km
 * sun-synchronous transfer inside five minutes, and the spacecraft circularises
 * itself at apogee.
 *
 * This is the same pairing `default mission` has always been for Soyuz-2.1a —
 * launcher to ~200 km, spacecraft the rest of the way — and
 * the dedicated mission check requires `evt.targetOrbit` for both.
 *
 * Measured at 25/50/90 % of the published 1 300 kg sun-synchronous rating, and
 * at the full rating: `evt.targetOrbit` at T+9 451 / 24 485 / 43 074 / 48 782 s
 * into 590-596 x 591-597 km at i = 97.79 deg. The clock is long because the
 * spacecraft's own engine is 22 N; that is the spacecraft, not the launcher,
 * and the launcher's own milestones are the ones asserted tightly below.
 */
function flyLongMarch2D(mass: number): Simulation {
  return flyReference('longmarch2d', 'jiuquan', 'sso', 'earthObs', mass, 24 * 3600);
}

describe('real missions', () => {
  it('Long March 2D delivers a sun-synchronous remote-sensing satellite from Jiuquan', () => {
    const site = siteById('jiuquan');
    const orbit = orbitById('sso');
    for (const mass of [325, 650, 1170]) { // 25 / 50 / 90 % of the 1 300 kg SSO rating
      const sim = flyLongMarch2D(mass);
      const log = `${mass} kg: ` + sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
      const keys = sim.events.map((e) => e.key);
      for (const k of [
        'evt.impact', 'evt.vehicleLost', 'evt.structuralFailure', 'evt.rangeSafety',
        'evt.offTargetOrbit', 'evt.insufficientDv',
      ]) {
        expect(keys, log).not.toContain(k);
      }
      // The mission is delivered, not merely survived.
      expect(keys, log).toContain('evt.targetOrbit');
      expect(sim.state.status, log).toBe('orbit');
      // On the physical apsides, as the flight is judged from plan S20-WL's group (c) ("11 ก"), not the osculating
      // ellipse of the last instant (on the parked re-baseline 573.6 × 599.9 km against 597.2 × 602.9 km physical
      // at 650 kg, instr-NOTES.md). The same quantity on the physical apsides, the same bounds: the owner's answer "3.ก" of 2026-10-18; the inclination is the conic's.
      const el = achievedElements(sim);
      expect(Math.abs(el.periapsisAlt - 600e3) / 1e3, log).toBeLessThanOrEqual(15);
      expect(Math.abs(el.apoapsisAlt - 600e3) / 1e3, log).toBeLessThanOrEqual(15);
      // The plane is the mission: a sun-synchronous launch that misses the
      // inclination has delivered nothing, whatever its altitude.
      const target = resolveTarget(orbit, site, LAUNCH_TIME);
      expect(Math.abs(el.i - target.inclination) * RAD, log).toBeLessThanOrEqual(0.3);
      // The launcher's own job, on the published CZ-2D clock: first-stage
      // cut-off ~T+160 s, insertion inside five and a half minutes, and the
      // spacecraft released on a transfer whose perigee is above the atmosphere
      // and whose apogee is the mission's own altitude.
      const park = sim.events.find((e) => e.key === 'evt.parkingOrbit')!;
      expect(park, log).toBeDefined();
      expect(Number(park.params!.pe), log).toBeGreaterThanOrEqual(190);
      expect(Number(park.params!.pe), log).toBeLessThanOrEqual(210);
      expect(Number(park.params!.ap), log).toBeGreaterThanOrEqual(590);
      expect(Number(park.params!.ap), log).toBeLessThanOrEqual(615);
      expect(insertionTime(sim), log).toBeGreaterThan(270);
      expect(insertionTime(sim), log).toBeLessThan(300);
    }
  }, 120000);
});

// ---------------------------------------------------------------------------
// Reference timelines
// ---------------------------------------------------------------------------

/**
 * Published ascent milestones and the band the model is held to.
 *
 * TWO COLUMNS OF INTENT, because they are two different claims and this table
 * used to blur them (review follow-up):
 *
 *   `published`   — the operator's callout. Documentation, and the source of
 *                   the numeric window below.
 *   `regression`  — the band that is ASSERTED. It is drawn around the MEASURED
 *                   value (±8 or ±10 s by convention), so any change to the
 *                   model shows up as a test failure. It is a self-consistency
 *                   band and says nothing about fidelity.
 *
 * A table headed "published vs model" whose assertion excludes the published
 * number is asserting the model's agreement with itself, so every milestone
 * whose MEASURED time falls outside its published callout is named in
 * `disagreements with the published callout` below, and that test fails if the
 * set changes — a new disagreement has to be acknowledged, and one that gets
 * fixed has to be removed. There are FIVE of them, and six rows of Vega-C with
 * one cause, listed with their causes in
 * that test's own comment — the same docs/PHYSICS.md §6a tabulates, and
 * the same the assertion at the bottom of this file spells out. It
 * reported two until the wave before last, because it compared the published
 * callout with the ±8-10 s `regression` band rather than with the model, and a
 * band drawn around the measured value absorbs up to 10 s of real disagreement;
 * comparing the model's own number gave nine, of which two (Soyuz-2.1a's and
 * Long March 3B/E's fairing jettison) have since closed by flying their
 * operators' published jettison time, and a third (Soyuz-2.1a's core cut-off)
 * on 2026-10-01 by its commanded GK-2, and a fourth (Ariane 64's core cut-off)
 * with the published core mass of plan S20-LV. This paragraph still said "nine"
 * after the first two closed (release review 2, minor #6).
 *
 * The oldest of the five is Falcon 9's max Q: T+55.4 s at 22.6 kPa against a
 * published 65-80 s at ~33 kPa. It is a DATA disagreement — `maxQThrottle`
 * starts the throttle bucket at 22 kPa and pins q there from T+45 s — and
 * PHYSICS.md §6a carries the measured sweep showing that raising `qStart`
 * moves MECO and fairing jettison out of their own windows instead of closing
 * it. The marker itself is correctly stamped at the peak; the q curve is what
 * is early and low. No code or data change: it is disclosed, not fixed.
 *
 * Mirrored in the "Reference timelines" section of docs/PHYSICS.md.
 */
interface Milestone {
  label: string;
  at: (sim: Simulation) => number;
  /** the operator's published callout, e.g. '65-80 s', '~460 s', 'MECO + 3 s' */
  published: string;
  /** regression band around the measured value, s — this is what is asserted */
  regression: [number, number];
}

/**
 * How much either side of a POINT callout ('~157 s') still counts as agreement:
 * 2 % of the callout, never less than 5 s.
 *
 * A range callout ('105-115 s') is the operator's own statement of the spread
 * and is used exactly as published. A point callout is a single rounded number
 * on a press-kit timeline, so comparing a continuous model to it needs a stated
 * band — and the point of this table is that the band is STATED, out here,
 * rather than smuggled in as the width of a regression guard. 2 % is the
 * precision these timelines are quoted to (a 5 s floor covers the sub-minute
 * callouts, where 2 % would be a second or less).
 */
const PUBLISHED_POINT_BAND = (t: number): number => Math.max(5, 0.02 * t);

/**
 * The published callout as a numeric window, parsed from the text so the two
 * cannot drift apart. `null` for a callout quoted relative to another event
 * ('MECO + 3 s'), which this table does not hold the model to on its own.
 */
function publishedWindow(published: string): [number, number] | null {
  const range = /^(\d+)\s*[-–]\s*(\d+)\s*s$/.exec(published);
  if (range) return [Number(range[1]), Number(range[2])];
  const point = /^~\s*(\d+)\s*s$/.exec(published);
  if (point) {
    const t = Number(point[1]);
    const band = PUBLISHED_POINT_BAND(t);
    return [t - band, t + band];
  }
  return null;
}

/**
 * Whether the MEASURED milestone agrees with the published callout.
 *
 * It used to compare the published window with the `regression` band instead,
 * and returned true on any overlap. Since `regression` is deliberately the
 * measured value ±8-10 s, that absorbed up to 10 s of real disagreement: two
 * rows whose own adjacent comments admitted they were outside the published
 * window (Electron's max Q and its MECO) were counted as agreeing, and the
 * "disagreements" list under-reported by design (review follow-up). The model
 * is what is being compared to the operator, so the model's number is what goes
 * in.
 */
function agreesWithPublished(m: Milestone, measured: number): boolean {
  const p = publishedWindow(m.published);
  if (p === null) return true;
  return measured >= p[0] && measured <= p[1];
}

function evTime(key: string, n = 0): (sim: Simulation) => number {
  return (sim) => {
    const hits = sim.events.filter((e) => e.key === key);
    return hits.length > n ? hits[n].t : -1;
  };
}
// `evt.maxQ` is now stamped with the time of the PEAK, not the time the peak was
// detected (audit item B40(5)). The detection lags by the width of the q
// plateau, which on a vehicle that flies a throttle bucket is tens of seconds:
// Falcon 9's peak was at T+50 s then and the old marker fired at T+69 s, close to the
// published T+72 s BY ACCIDENT. Correcting the timestamp therefore makes the
// disagreement visible instead of cancelling it, and the windows below moved
// with it. What is left is a real calibration gap in the q profile itself — the
// modelled peak is ~20 s early and ~25 % low, because the throttle bucket in
// src/data/vehicles.ts starts at 22 kPa and pins q there. That is vehicle data,
// not a guidance defect, and it is recorded here rather than hidden in a window.
const maxQTime = evTime('evt.maxQ');

function flyReference(vehicle: string, site: string, orbit: string, satellite: string, mass: number, maxTime = 2 * 3600): Simulation {
  const spec = VEHICLES.find((v) => v.id === vehicle)!;
  const cfg: MissionConfig = {
    vehicleId: vehicle, satelliteId: satellite, siteId: site, orbit: orbitById(orbit),
    launchTime: orbitById(orbit).raanMode === 'free' ? LAUNCH_TIME
      : launchWindows(orbitById(orbit), siteById(site), LAUNCH_TIME, 1)[0].time,
    guidance: { ...DEFAULT_GUIDANCE, ...(spec.guidanceDefaults ?? {}) },
    guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: mass,
  };
  const sim = new Simulation(cfg, { headless: true });
  let guard = 0;
  while (!sim.done && sim.state.t < maxTime && guard++ < 400000) sim.step(sim.suggestedDt());
  return sim;
}

const REFERENCE_MISSIONS: { name: string; fly: () => Simulation; milestones: Milestone[] }[] = [
  {
    name: 'Falcon 9, Starlink-class 15.6 t to the ISS plane',
    fly: () => flyReference('falcon9', 'cape', 'iss', 'starlink', 15600),
    milestones: [
      { label: 'max Q', at: maxQTime, published: '65-80 s', regression: [44, 58] },
      { label: 'MECO', at: evTime('evt.meco'), published: '150-165 s', regression: [146, 166] },
      { label: 'stage separation', at: evTime('evt.stageSep'), published: 'MECO + 3 s', regression: [149, 169] },
      { label: 'MVac ignition', at: evTime('evt.ignition', 1), published: 'MECO + 7 s', regression: [153, 173] },
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '190-230 s', regression: [185, 235] },
      { label: 'SECO', at: evTime('evt.seco'), published: '500-560 s', regression: [495, 565] },
    ],
  },
  {
    name: 'Soyuz-2.1a, 7.15 t crew ship from Baikonur to the ISS',
    fly: () => flyReference('soyuz21a', 'baikonur', 'iss', 'crew', 7150, 6 * 3600),
    milestones: [
      { label: 'booster separation', at: evTime('evt.boosterSep'), published: '~118 s', regression: [112, 128] },
      // flown on the published time, T+153.3 s (`fairing.sepTime`)
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '~153 s', regression: [148, 185] },
      { label: 'core cut-off', at: evTime('evt.meco'), published: '~287 s', regression: [275, 305] },
      { label: 'third-stage cut-off (SECO)', at: evTime('evt.seco'), published: '~528 s', regression: [500, 570] },
    ],
  },
  {
    name: 'H3-22, 5 t to 500 km',
    fly: () => flyReference('h3', 'tanegashima', 'leo', 'cubesats', 5000),
    milestones: [
      { label: 'SRB-3 burnout', at: evTime('evt.boosterBurnout'), published: '105-115 s', regression: [100, 118] },
      { label: 'SRB-3 separation', at: evTime('evt.boosterSep'), published: '107-117 s', regression: [102, 120] },
      { label: 'MECO', at: evTime('evt.meco'), published: '300-330 s', regression: [295, 335] },
    ],
  },
  {
    name: 'Electron, 200 kg to sun-synchronous orbit',
    fly: () => flyReference('electron', 'mahia', 'sso', 'cubesats', 200),
    milestones: [
      // This wave corrected Rutherford from the file's old 24.9 / 27.5 kN to
      // the published 24 kN sea level / 25.8 kN vacuum (see src/data/parts.ts), which
      // is a change to an existing vehicle: the nine-engine mean mass flow is
      // 68.4 kg/s, the 9.7 t first stage burns 142 s instead of 132 s, and
      // measured MECO moves from T+129 s (pre-wave, docs/history/AUDIT-2026-09-16.md
      // line 509) to T+138 s against the published 145-155 s — still 7 s
      // (5 %) early, and recorded as such rather than papered over. Max Q is
      // early too, at T+55 s against a published 60-70 s; that one is the drag
      // model, not the engine.
      //
      // S20-LV went to the figures of Rocket Lab's own guide, 24.91 / 27.47 kN
      // and the published masses: MECO at T+130.4 s, max Q at T+47.3 s, and the
      // fairing at the guide's own T+184 s, by construction like Ariane 6's.
      //
      // Every window here is the measured value ±8 s, so a change of any kind
      // shows up. Closing the remaining gap to the published callouts is a
      // separate job, and when it happens these numbers move and this table is
      // updated with them.
      { label: 'max Q', at: maxQTime, published: '60-70 s', regression: [39, 55] },
      { label: 'MECO', at: evTime('evt.meco'), published: '145-155 s', regression: [122, 138] },
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '~184 s', regression: [176, 192] },
    ],
  },
  {
    name: 'PSLV-XL, 1.75 t to sun-synchronous orbit',
    fly: () => flyReference('pslvxl', 'sriharikota', 'sso', 'cubesats', 1750),
    milestones: [
      { label: 'PS1 separation', at: evTime('evt.stageSep'), published: '~110 s', regression: [100, 122] },
      { label: 'PS2 cut-off', at: evTime('evt.stageCutoff'), published: '~260 s', regression: [240, 285] },
      // PS3 is a fixed-impulse solid: its burn time follows from the modelled
      // grain, and it ends earlier than the published window.
      { label: 'PS3 cut-off', at: evTime('evt.stageCutoff', 1), published: '400-600 s', regression: [330, 600] },
    ],
  },
  {
    name: 'Ariane 64, 5.75 t to GTO',
    fly: () => flyReference('ariane64', 'kourou', 'gto', 'cubesats', 5750),
    milestones: [
      // The P120C mean thrust is now derived from the grain mass and the
      // published 135 s burn time (see the P120C part in src/data/parts.ts), so
      // separation lands inside the published band instead of ~24 s early.
      { label: 'P120C separation', at: evTime('evt.boosterSep'), published: '130-140 s', regression: [130, 145] },
      // Flown on the published TIMELINE, not on the heating placard: Ariane 6
      // publishes a jettison callout and Arianespace flies it, so
      // `fairing.sepTime` is VA267's 191 s in vehicles.ts (200 s before S20-LV)
      // and the model reproduces it by construction (measured T+191.0 s). This band is therefore a
      // regression guard on the mechanism, not evidence about the trajectory.
      //
      // It replaces a `heatFluxLimit: 900` W/m². That one was at least within
      // sight of the 1135 W/m² industry criterion; the three other vehicles
      // that carried the field were not, and the whole set is gone — see
      // `FairingSpec.sepTime` in src/types.ts.
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '~191 s', regression: [184, 200] },
      { label: 'core cut-off', at: evTime('evt.meco'), published: '~460 s', regression: [447, 467] },
    ],
  },
  {
    name: 'Vega-C, 1.65 t to 500 km from Kourou',
    fly: () => flyReference('vegac', 'kourou', 'leo', 'cubesats', 1650),
    milestones: [
      // The Vega C User's Manual, Issue 1 (September 2025), Fig. 1.4.1.a and 2.3.1.a. The coasts after the two Zefiros are its own (vehicles.ts); the
      // whole sequence runs 10 s ahead of it, because the app drops the P120C as it burns out and the real one stays on for 10 s first (a modelling choice, docs/PHYSICS.md §6a).
      { label: 'P120C burnout', at: evTime('evt.meco'), published: '~136 s', regression: [130, 142] },
      { label: 'P120C separation', at: evTime('evt.stageSep'), published: '~146 s', regression: [130, 142] },
      // the P120C's separation and the motor's 92.9 s of burn; the manual gives no time for its ignition
      { label: 'Zefiro 40 cut-off', at: evTime('evt.stageCutoff'), published: '~239 s', regression: [222, 236] },
      { label: 'Zefiro 40 separation', at: evTime('evt.stageSep', 1), published: '~264 s', regression: [247, 261] },
      { label: 'Zefiro 9 ignition', at: evTime('evt.ignition', 2), published: '~272 s', regression: [255, 269] },
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '~277 s', regression: [260, 274] },
      { label: 'Zefiro 9 separation', at: evTime('evt.stageSep', 2), published: '~430 s', regression: [402, 420] },
      // The first AVUM+ ignition is the mission's own (T+447 to 1091 s in the kits); the check below records it.
    ],
  },
  {
    name: 'Long March 2D, 1.3 t to sun-synchronous orbit from Jiuquan',
    fly: () => flyReference('longmarch2d', 'jiuquan', 'sso', 'cubesats', 1300),
    milestones: [
      { label: 'first-stage cut-off', at: evTime('evt.meco'), published: '~160 s', regression: [148, 163] },
      { label: 'stage separation', at: evTime('evt.stageSep'), published: 'cut-off + ~1 s', regression: [149, 164] },
      // Flown on the published timeline (`fairing.sepTime` = 220 s): measured
      // T+220.2 s. The `heatFluxLimit: 50` W/m² this replaces was 23x below the
      // industry criterion and back-solved from this same callout.
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '~220 s', regression: [209, 225] },
    ],
  },
  {
    name: 'Long March 3B/E, 5.5 t to GTO from Xichang',
    fly: () => flyReference('longmarch3be', 'xichang', 'gto', 'cubesats', 5500),
    milestones: [
      { label: 'booster separation', at: evTime('evt.boosterSep'), published: '~140 s', regression: [135, 147] },
      { label: 'first/second stage separation', at: evTime('evt.stageSep'), published: '~158 s', regression: [153, 165] },
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '~215 s', regression: [215, 231] },
      { label: 'second-stage cut-off', at: evTime('evt.stageCutoff'), published: '~345 s', regression: [336, 350] },
    ],
  },
  {
    name: 'H-IIA 202, 4.1 t to GTO from Tanegashima',
    fly: () => flyReference('h2a202', 'tanegashima', 'gto', 'cubesats', 4100),
    milestones: [
      { label: 'SRB-A burnout', at: evTime('evt.boosterBurnout'), published: '~100 s', regression: [96, 106] },
      { label: 'SRB-A separation', at: evTime('evt.boosterSep'), published: '~108 s', regression: [104, 114] },
      // The worst of the four: a `heatFluxLimit` of 14 W/m², 81x below the
      // 1135 W/m² industry criterion and about 0.0012 BTU/ft²·s, back-solved so
      // that a placard this trajectory clears at ~115 km would fire at the
      // published time. Now flown on the published timeline
      // (`fairing.sepTime` = 250 s): measured T+250.2 s, and this row no longer
      // appears in `disagreements with the published callout` below.
      { label: 'fairing jettison', at: evTime('evt.fairingSep'), published: '~250 s', regression: [242, 258] },
      { label: 'core cut-off (MECO)', at: evTime('evt.meco'), published: '~396 s', regression: [383, 397] },
    ],
  },
];

describe('reference timelines', () => {
  for (const mission of REFERENCE_MISSIONS) {
    it(mission.name, () => {
      const sim = mission.fly();
      const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
      for (const m of mission.milestones) {
        const t = m.at(sim);
        const note = agreesWithPublished(m, t) ? '' : ' [the model does NOT agree with the published callout]';
        expect(t, `${m.label} not reached (${log})`).toBeGreaterThan(0);
        expect(t, `${m.label} at T+${t.toFixed(1)} s, published ${m.published}${note}`).toBeGreaterThanOrEqual(m.regression[0]);
        expect(t, `${m.label} at T+${t.toFixed(1)} s, published ${m.published}${note}`).toBeLessThanOrEqual(m.regression[1]);
      }
    }, 60000);
  }

  /**
   * Every milestone whose MEASURED time falls outside the published callout.
   *
   * Listing them is the point: a reader of the table above cannot then mistake
   * a green test for agreement with the published profile.
   *
   * This list was two entries long, and that was an artefact of how it was
   * computed rather than a statement about the model. It compared the published
   * window with the ±8-10 s REGRESSION band around the measured value, so a
   * milestone up to 10 s outside the callout still "overlapped" it; two rows
   * whose own comments in the table above say they are outside the published
   * window (Electron's max Q at T+51 s against 60-70 s, and its MECO at T+138 s
   * against 145-155 s) were counted as agreeing (review follow-up). Comparing
   * the model's own number instead gave nine, and every one of them was
   * already there. Five are left; those that closed are at the bottom of
   * this comment.
   *
   * What each is, with what is known about the cause:
   *
   *  - Falcon 9 max Q (T+47 s vs 65-80 s) and Electron max Q (T+47 s vs
   *    60-70 s) — `evt.maxQ` is stamped at the PEAK, not at the time the peak
   *    was detected, so the ~20 s the old marker lagged by no longer cancels the
   *    model's early, low q profile. On Falcon 9 the throttle bucket in
   *    vehicles.ts starts at 22 kPa and pins q there; on Electron it is the drag
   *    model. Both are data, not guidance.
   *
   *    Raising Falcon 9's `qStart` to the real ~33 kPa peak was tried and
   *    measured (the table is in docs/PHYSICS.md §6a and next to the value in
   *    vehicles.ts): with the published first-stage masses the marker moves to
   *    T+61.3 s and still misses 65-80 s, and removing the bucket entirely does
   *    no better — the peak TIME is a property of the ascent profile, not of
   *    the bucket — so no value of `qStart` takes this row off the list. (With
   *    the earlier masses it also pushed MECO and fairing jettison out of their
   *    windows; with the published ones they stay in, and the bucket stays at
   *    22 kPa because a later one moves the early ascent further from the
   *    webcast telemetry in docs/VALIDATION.md.)
   *  - Electron MECO (T+130 s vs 145-155 s) — the 24.91 / 27.47 kN of Rocket
   *    Lab's guide (S20-LV) empties the published propellant sooner
   *    than its flights do: they throttle, and no published figure says how much. (T+138 s on the 24 / 25.8 kN before.)
   *  - H3-22 SRB-3 burnout (T+104.1 s vs 105-115 s) — 0.9 s early, the smallest
   *    disagreement in the table and the one most likely to flip. It is listed
   *    rather than rounded away because the rule here is the published window,
   *    not a judgement about which misses are interesting.
   *  - PSLV-XL PS3 cut-off (T+385 s vs 400-600 s) — PS3 is a fixed-impulse
   *    solid, so its burn time follows from the modelled grain.
   *
   * Ariane 64's core cut-off (T+445 s vs ~460 s) left it with S20-LV: the
   * core's published 154 t (145 t before) last to T+457 s.
   *
   * That is five, which is the number the file header and docs/PHYSICS.md §6a
   * both quote.
   *
   *  - Vega-C, six more rows with one cause: its P120C goes at T+136.1 s, as it burns out, where the manual's burn time of 135.7 s ends in
   *    a separation at T+146 s, so all that follows is 10 s ahead of the manual. The Zefiro 9 goes 19 s ahead, as this light payload
   *    has its orbit after 106 s of the motor's 120. The rows were held before to times without a source
   *    (~220 s for the fairing, ~231 s for the Zefiro 9), which the launch kits do not show.
   *
   * Soyuz-2.1a's core cut-off (T+294 s vs ~287 s) left it on 2026-10-01, by
   * the mechanism too: the core is shut down by its GK-2 command at T+285.05 s
   * with propellant aboard, as the R-7's is, instead of running dry, and it
   * carries its published load (the 87 000 kg held to the clock is gone;
   * src/data/parts.ts). The time agrees by construction; the propellant left
   * at it, 1.3 %, is the prediction (docs/VALIDATION.md §3).
   *
   * TWO ROWS LEFT THIS LIST in the fleet-data wave, and both left it the way
   * H-IIA's did — by changing the mechanism, not by widening a band. Soyuz-2.1a
   * (T+176 s vs ~157 s) and Long March 3B/E (T+223 s vs ~215 s) both dropped
   * their fairings on the heating placard, which those two trajectories reach
   * 4-12 % later than the operator's callout. Both operators publish a jettison
   * TIME and fly it, so both now carry `fairing.sepTime` like Ariane 6,
   * H-IIA and Long March 2D before them, and both agree by construction.
   * Falcon 9 stays on the physical placard: it is not outside its published
   * window, so there is nothing to model around. (Electron flies its guide's
   * T+184 s since S20-LV.)
   *
   * H-IIA 202's fairing jettison used to be on this list. It is gone because
   * the mechanism changed, not because a band was widened: the four fitted
   * `heatFluxLimit` values (down to 14 W/m² against a 1135 W/m² criterion) were
   * replaced by `fairing.sepTime`, the published jettison time these operators
   * actually fly. That makes those four rows agree by construction, which is
   * why their comments say so instead of claiming a trajectory result.
   */
  it('disagreements with the published callout', () => {
    const disagree: string[] = [];
    for (const mission of REFERENCE_MISSIONS) {
      const sim = mission.fly();
      for (const m of mission.milestones) {
        if (!agreesWithPublished(m, m.at(sim))) disagree.push(`${mission.name} › ${m.label}`);
      }
    }
    expect(disagree.sort()).toEqual([
      'Electron, 200 kg to sun-synchronous orbit › MECO',
      'Electron, 200 kg to sun-synchronous orbit › max Q',
      'Falcon 9, Starlink-class 15.6 t to the ISS plane › max Q',
      'H3-22, 5 t to 500 km › SRB-3 burnout',
      'PSLV-XL, 1.75 t to sun-synchronous orbit › PS3 cut-off',
      'Vega-C, 1.65 t to 500 km from Kourou › P120C separation',
      'Vega-C, 1.65 t to 500 km from Kourou › Zefiro 40 cut-off',
      'Vega-C, 1.65 t to 500 km from Kourou › Zefiro 40 separation',
      'Vega-C, 1.65 t to 500 km from Kourou › Zefiro 9 ignition',
      'Vega-C, 1.65 t to 500 km from Kourou › Zefiro 9 separation',
      'Vega-C, 1.65 t to 500 km from Kourou › fairing jettison',
    ]);
  }, 180000);
});

/**
 * W-L changed the event sequence in this fixture. This checks regression
 * against the model, with the published comparison kept in VALIDATION.
 */
describe('known profile deviations', () => {
  it('Vega-C records the first AVUM+ ignition before the later burn', () => {
    const sim = flyReference('vegac', 'kourou', 'leo', 'cubesats', 1650, 3 * 3600);
    const t = evTime('evt.ignition', 3)(sim);
    // AVUM+ first trims once the Zefiro 9 is gone, 43 s after its cut-off, and then waits for the apogee (335.44 s and 3017.7 s while the solids followed
    // one another at once). A start that gave up its wait for that separation after 30 s relit the spent Zefiro 9 before it.
    expect(t).toBeGreaterThanOrEqual(evTime('evt.stageSep', 2)(sim));
    expect(t).toBeCloseTo(411.3, 0);
    expect(evTime('evt.ignition', 4)(sim)).toBeCloseTo(3055.5, 0);
  }, 60000);

  /**
   * A geostationary transfer takes a revolution to close, and the clock is a
   * user-facing fact rather than a defect.
   *
   * Ariane 64's reference GTO mission reached `evt.targetOrbit` at T+1067 s with
   * the old (peak-as-mean) 3 200 / 3 400 kN P120C, which burned the grain out
   * 20 s early. With the corrected mean thrust and the motor's own 1.52 peak
   * factor the ascent hands the Vinci a slightly different orbit, the apogee
   * burn falls a whole revolution later, and the mission completes around
   * T+7 000 s — the same orbit, two hours instead of eighteen minutes.
   *
   * The horizon matters as much as the window: the burn ignites at T+6 972 s,
   * so a two-hour flight stops mid-burn and measures nothing. Pinned here so
   * that a wave which changes either the motor or the apogee-burn scheduling
   * sees the mission duration move rather than discovering it in the UI.
   *
   * S20-LV: on Vulcain 2.1's 1 371 kN and the published masses the apogee burn
   * leaves the perigee low, and a trim one revolution on ends the mission at
   * T+25 827 s, so the horizon is ten hours now. On the ascent plan the first
   * burn starts two seconds after the cut-off and the trim ends it at T+19 871 s.
   */
  it("Ariane 64's GTO mission completes a revolution after insertion", () => {
    const sim = flyReference('ariane64', 'kourou', 'gto', 'cubesats', 5750, 10 * 3600);
    const t = evTime('evt.targetOrbit')(sim);
    const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
    expect(t, log).toBeGreaterThan(18500);
    expect(t, log).toBeLessThan(21500);
  }, 60000);
});

// The sun-synchronous exclusion table above is only honest if the azimuth it
// quotes is the one the mission planner would actually fly.
describe('range safety', () => {
  it('azimuthAllowedFor agrees with the planned azimuth', () => {
    for (const v of VEHICLES) {
      const site = siteById(v.sites[0]);
      const inc = resolveTarget(orbitById('sso'), site, LAUNCH_TIME).inclination;
      const allowed = azimuthAllowedFor(site, inc);
      expect(allowed, `${v.id} from ${site.id}`).toBe(!SITE_GEOMETRY[`${v.id}/sso/25`]);
      expect(inc, 'the sso preset must be retrograde').toBeGreaterThan(90 * DEG);
    }
  });

  /**
   * ...for every row of the matrix, not only the sun-synchronous ones, and
   * against the heading the plan FLIES rather than one recomputed here.
   *
   * Until this wave 38 accepted rows flew a heading outside their own site's
   * window while the plan called them reachable: the planner always took the
   * northbound solution below 75°, so H3 and H-IIA left Tanegashima on 88.1°
   * against a 90–190° window, and every ISS-plane row from Tanegashima,
   * Wenchang, Sriharikota and Mahia went north-east into a sector those ranges
   * close. They now fly the mirror heading, which the window licenses and which
   * reaches the same plane (tests/range-safety.test.ts has the measurement).
   * A row flown with a dogleg leaves on the window's edge itself, which counts
   * as inside to the 0.05° the plan's own insertion orbit moves a heading by.
   */
  it('every row the matrix flies leaves on a heading its site licenses', () => {
    const outside: string[] = [];
    for (const c of fleetCases()) {
      const site = siteById(c.site);
      const orbit = orbitById(c.orbit);
      const spec = VEHICLES.find((v) => v.id === c.vehicle)!;
      const plan = planMission({
        vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit,
        launchTime: orbit.raanMode === 'free' ? LAUNCH_TIME : launchWindows(orbit, site, LAUNCH_TIME, 1)[0].time,
        guidance: { ...DEFAULT_GUIDANCE, ...(spec.guidanceDefaults ?? {}) }, guidanceResolved: true,
        failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass,
      }, site, spec);
      expect(plan.inclinationReachable, caseKey(c)).toBe(true);
      if (![0, 0.05, -0.05].some((d) => azimuthInWindow(site, plan.azimuthRotating + d * DEG))) {
        outside.push(`${caseKey(c)}: ${(plan.azimuthRotating * RAD).toFixed(2)}° from ${site.id} (${site.azimuthMin}–${site.azimuthMax}°)`);
      }
    }
    expect(outside, outside.join('\n')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Single-shot direct insertion (wave-1 hand-off (a))
// ---------------------------------------------------------------------------

/**
 * A stack with no restartable stage anywhere cuts off ON the mission orbit.
 *
 * Everything else in `checkAscent` assumes a later burn exists: the apoapsis
 * guard and the "stalled" clause are both gated on `canReigniteAfterCutoff`,
 * and the periapsis gate waits for an orbit such a stack may never reach. So
 * Soyuz-2.1a with an inert payload used to burn its Blok I to depletion and end
 * off target with kilometres per second unused, whatever it was aimed at.
 * `singleShotCutoff` gives it the two stopping conditions a single burn has:
 * the orbit is already the mission's, or the residual has stopped improving.
 */
function flyCircular(vehicle: string, site: string, mass: number, hKm: number, inc: number | 'sso' | 'site'): Simulation {
  const spec = VEHICLES.find((v) => v.id === vehicle)!;
  const orbit = {
    id: 'direct', name: 'direct', perigee: hKm * 1000, apogee: hKm * 1000,
    inclination: inc, argPerigee: 0, raanMode: 'free' as const, description: '',
  };
  const sim = new Simulation({
    vehicleId: vehicle, satelliteId: 'cubesats', siteId: site, orbit,
    launchTime: LAUNCH_TIME,
    guidance: { ...DEFAULT_GUIDANCE, ...(spec.guidanceDefaults ?? {}) }, guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: mass,
  }, { headless: true });
  let guard = 0;
  while (!sim.done && sim.state.t < 3 * 3600 && guard++ < 400000) sim.step(sim.suggestedDt());
  return sim;
}

/**
 * The measured grid behind `DIRECT_INSERTION_CEILING`, in ONE place — and, as
 * of this wave, MEASURED BY A TEST rather than written down next to one.
 *
 * mission.ts used to carry its own copy of this grid in the constant's doc
 * comment, and the two disagreed by 31 000 km of apoapsis on the 300 km row
 * because that copy was never re-measured after the guidance changed under it.
 * De-duplicating it did not fix the failure mode, only its address: the single
 * surviving copy was a prose table that nothing asserted, and it was already
 * 3-6 km stale in its Long March 2D column on the day it shipped (review
 * follow-up).
 *
 * So the grid is now data, and `the grid behind DIRECT_INSERTION_CEILING`
 * below flies every cell and checks both the verdict and the orbit. A cell
 * cannot drift from the constant it justifies without turning a test red.
 *
 * All nine cells close for Soyuz-2.1a, 300 km included, since the ascent
 * plan flies its core (2026-12-25). Long March 2D
 * closes only at 200 km, with half and with 90 % of its rating as an
 * inert payload (nowhere before the ascent plan), which is why all seven of its matrix rows are
 * ARCHITECTURE exclusions and why its dedicated mission flies a spacecraft with
 * its own propulsion.
 */
interface DirectInsertionCell {
  vehicle: string;
  site: string;
  /** payload, kg */
  mass: number;
  /** circular target, km */
  hKm: number;
  /** whether the single burn cuts off ON the target orbit (`evt.targetOrbit`) */
  closes: boolean;
  /** measured periapsis × apoapsis at the end of the flight, km */
  pe: number;
  ap: number;
}

/** Band each measured cell is held to, km — a regression guard, not a tolerance. */
const GRID_BAND = 3;

const DIRECT_INSERTION_GRID: DirectInsertionCell[] = [
  // Soyuz-2.1a from Baikonur at 1.755 / 3.51 / 6.318 t. Those were 25 / 50 /
  // 90 % of a 7.02 t LEO rating; the rating is now the published 7.43 t to
  // 240 km x 51.6 deg from Baikonur (audit item B26), and the masses are left
  // where they are ON PURPOSE — this grid is a measurement of where the
  // single-burn profile closes as a function of payload and target altitude, so
  // re-scaling it to a new percentage would throw away the measurement and
  // change the constant it justifies for a reason that has nothing to do with
  // the trajectory. Every cell below was re-measured after that wave's data
  // changes; the fairing now leaves on Soyuz's published T+157 s callout rather
  // than on the heating placard, which moves the heaviest 300 km cell from
  // 110.7 x 745.3 km to 114.6 x 754.5 km and the rest by under a kilometre.
  // Re-measured again when engines gained their start-up and tail-off
  // transients (roadmap P02): every verdict held, the healthy cells moved by
  // under 2 km, and the failing 6.3 t / 300 km cell moved to 103.8 x 729.8 km —
  // its third stage spends half a second of its burn spinning up, and the
  // flight ends `failed` at depletion, before the tail-off that would have
  // given the impulse back. Re-measured once more when the fairing became the
  // 4.11 × 11.43 m unit with its own adapter (owner's figures, 2026-09-25; it
  // was 3.7 × 10.1 m on an adapter of its own): every verdict held, the cells
  // that reach orbit moved by up to 4.3 km of apoapsis, and the failing 6.3 t /
  // 300 km cell, which carries the wider fairing's drag longest on the heaviest
  // stack, moved to 88.7 x 700.9 km. Re-measured on 2026-10-01, when Soyuz-2.1a
  // took its published engines and loads, its commanded cut-offs and the R-7's
  // stored pitch programme (docs/VALIDATION.md §3): every verdict held; the
  // 250 km cells moved by up to 79 km of apoapsis, the profile's own flight
  // through the strap-on and core phases now fixed whatever the target, and
  // the heaviest 300 km cell, `failed` with its tanks dry before, now reaches a
  // 144.0 x 879.6 km ellipse like the lighter two. Re-measured again for the
  // hot staging and the cargo payload section's 3.0 m fairing (same day, second
  // pass): every verdict held, the cells moved by up to 30 km of apoapsis and
  // 6 km of periapsis (the 6.3 t / 250 km one, which no longer runs short).
  // On W-L the two lighter 250 km cells close. Re-measured 2026-12-24 on the ascent
  // plan (docs/PHYSICS.md §5.1): every verdict here held, and the cells that miss do
  // so by tens of kilometres now, 240-260 x 320 km at the heaviest target where they
  // were 146 x 890-918 km. The 300 km planning limit stays. Re-measured 2026-12-25, when the
  // ascent plan took the core's burn from the crew's stored programme (docs/VALIDATION.md §3):
  // all nine cells close, where four of the six above 200 km missed by 20 to 60 km.
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 1755, hKm: 200, closes: true, pe: 198.3, ap: 201.9 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 3510, hKm: 200, closes: true, pe: 200.0, ap: 202.8 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 6318, hKm: 200, closes: true, pe: 199.2, ap: 202.1 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 1755, hKm: 250, closes: true, pe: 249.2, ap: 252.7 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 3510, hKm: 250, closes: true, pe: 248.4, ap: 252.2 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 6318, hKm: 250, closes: true, pe: 250.0, ap: 253.0 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 1755, hKm: 300, closes: true, pe: 298.6, ap: 302.8 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 3510, hKm: 300, closes: true, pe: 299.9, ap: 303.3 },
  { vehicle: 'soyuz21a', site: 'baikonur', mass: 6318, hKm: 300, closes: true, pe: 298.9, ap: 302.6 },
  // Long March 2D from Jiuquan at 25 / 50 / 90 % of its 1.3 t sun-synchronous
  // rating. Re-measured 2026-12-24 on the ascent plan: the two heavier payloads close at
  // 200 km, the first cells of this vehicle that do, and the rest end within
  // 99 km of the target where they ended up to 2 230 km above it. Re-measured when
  // the planner started flying the heading the site's window licenses: the
  // 'site' inclination (41.0°) used to leave Jiuquan on 87.7°, north of its
  // 90–200° window across Mongolia, and now leaves on the 92.3° southbound
  // mirror (tests/range-safety.test.ts); the cells moved by up to 6 km of
  // apoapsis and none changed its verdict. The
  // engine transients (P02) moved them by up to 9 km of apoapsis and 3 km of
  // periapsis, again with no verdict changing: a single burn to depletion on a
  // lofted arc is where a second's difference in the second stage's cut-off
  // shows most.
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 325, hKm: 200, closes: false, pe: 195.6, ap: 224.3 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 650, hKm: 200, closes: true, pe: 194.1, ap: 206.8 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 1170, hKm: 200, closes: true, pe: 195.1, ap: 208.4 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 325, hKm: 250, closes: false, pe: 202.0, ap: 265.4 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 650, hKm: 250, closes: false, pe: 202.8, ap: 268.9 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 1170, hKm: 250, closes: false, pe: 203.9, ap: 267.7 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 325, hKm: 300, closes: false, pe: 201.4, ap: 313.5 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 650, hKm: 300, closes: false, pe: 202.1, ap: 316.9 },
  { vehicle: 'longmarch2d', site: 'jiuquan', mass: 1170, hKm: 300, closes: false, pe: 203.2, ap: 315.5 },
];

describe('single-shot direct insertion', () => {
  it('the grid behind DIRECT_INSERTION_CEILING', () => {
    for (const cell of DIRECT_INSERTION_GRID) {
      const sim = flyCircular(cell.vehicle, cell.site, cell.mass, cell.hKm, 'site');
      const el = achievedElements(sim);
      const closes = sim.events.some((e) => e.key === 'evt.targetOrbit');
      const where = `${cell.vehicle} + ${cell.mass} kg at ${cell.hKm} km: measured `
        + `${(el.periapsisAlt / 1e3).toFixed(1)} x ${(el.apoapsisAlt / 1e3).toFixed(1)} km, closes=${closes}`;
      expect(closes, where).toBe(cell.closes);
      expect(Math.abs(el.periapsisAlt / 1e3 - cell.pe), where).toBeLessThanOrEqual(GRID_BAND);
      expect(Math.abs(el.apoapsisAlt / 1e3 - cell.ap), where).toBeLessThanOrEqual(GRID_BAND);
    }
    // Soyuz-2.1a closes everywhere, Long March 2D at the lowest target alone.
    const closing = DIRECT_INSERTION_GRID.filter((c) => c.closes);
    expect(closing.map((c) => [c.hKm, c.mass])).toEqual([
      [200, 1755], [200, 3510], [200, 6318], [250, 1755], [250, 3510], [250, 6318], [300, 1755], [300, 3510], [300, 6318], [200, 650], [200, 1170],
    ]);
    expect(closing.filter((c) => c.vehicle !== 'soyuz21a').map((c) => c.vehicle)).toEqual(['longmarch2d', 'longmarch2d']);
    expect(DIRECT_INSERTION_CEILING).toBeGreaterThanOrEqual(200e3);
  }, 180000);

  it('Soyuz-2.1a with an inert payload cuts off on a 200 km circular orbit', () => {
    for (const mass of [1755, 3510, 6318]) {
      const sim = flyCircular('soyuz21a', 'baikonur', mass, 200, 'site');
      const log = `${mass} kg: ` + sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
      // Nothing above the Blok I can burn, so the plan must contain no burns at
      // all: this is a direct insertion, not a parking orbit.
      expect(sim.plan.insertionAltitude, log).toBe(200e3);
      expect(sim.plan.insertionApoapsis, log).toBe(200e3);
      expect(sim.plan.burns.length, log).toBe(0);
      expect(sim.events.map((e) => e.key), log).toContain('evt.targetOrbit');
      expect(sim.events.map((e) => e.key), log).not.toContain('evt.offTargetOrbit');
      expect(sim.state.status, log).toBe('orbit');
      // On the physical apsides, as the flight is judged from plan S20-WL's group (c) ("11 ก"). The figures below
      // were the conic of the cut-off's instant; on the parked re-baseline the conic read 190.9 × 200.0 km at
      // 1 755 kg (margin 0.9 km) and the physical apsides 199.0 × 201.6, 199.3 × 203.5 and 197.7 × 204.6 km at the
      // three masses (margins 8.4, 6.5 and 5.4 km; instr-NOTES.md). The same quantity on the physical apsides, the same bounds: the owner's answer "3.ก" of 2026-10-18.
      const el = achievedElements(sim);
      // Two-sided, and with the MARGIN asserted rather than discovered.
      //
      // This row used to read 190.4 x 200.1 km against a 10 km band — 395 m of
      // margin, 4 % of the tolerance, while four places in the tree (this test,
      // mission.ts, simulation.ts and docs/PHYSICS.md) all quoted it as
      // "198 x 201" (review follow-up). Any change to the atmosphere, the loss
      // bookkeeping or the guidance would have flipped it to
      // `evt.offTargetOrbit` and this test to red, and nobody would have
      // expected it to.
      //
      // The cause was `singleShotCutoff` asking "is the orbit the mission's?"
      // at the full acceptance band, so it shut the engine down the instant the
      // still-climbing perigee crossed the LOW EDGE of the band. It now asks at
      // a quarter of the band (`SINGLE_SHOT_CUTOFF_BAND`), the measurement was
      // 197.2-198.7 x 200.1-200.6 km (198.3-200.0 x 201.9-202.8 on the ascent plan), and the margin below is the assertion
      // that keeps it honest.
      const peMiss = Math.abs(el.periapsisAlt - 200e3) / 1e3;
      const apMiss = Math.abs(el.apoapsisAlt - 200e3) / 1e3;
      expect(peMiss, log).toBeLessThanOrEqual(10);
      expect(apMiss, log).toBeLessThanOrEqual(10);
      expect(10 - Math.max(peMiss, apMiss), `margin to the acceptance band, ${log}`).toBeGreaterThan(5);
      // The point of the fix: it stops with propellant left instead of burning
      // the orbit past the target.
      expect(sim.vehicle.deltaVRemaining(), log).toBeGreaterThan(300);
    }
  }, 60000);

  /**
   * ...and the same stack aimed far above the band the profile closes in is
   * aimed at the transfer orbit it CAN fly, not at a runaway.
   *
   * This is the guard on `DIRECT_INSERTION_CEILING`: when it was lifted to
   * 1000 km the same flight inserted at 271 x 32 564 km. The mission is still
   * off target — nothing can raise the perigee — but the orbit it ends in is
   * the best one a single burn reaches, not an accident.
   */
  it('a single-shot stack aimed above the ceiling flies the transfer orbit instead of a runaway', () => {
    const sim = flyCircular('soyuz21a', 'baikonur', 1755, 500, 'site');
    const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
    expect(sim.plan.insertionAltitude, log).toBe(200e3);
    expect(sim.plan.insertionApoapsis, log).toBe(500e3);
    const el = sim.state.elements;
    expect(el.apoapsisAlt / 1e3, log).toBeGreaterThan(480);
    expect(el.apoapsisAlt / 1e3, log).toBeLessThan(520);
    expect(el.periapsisAlt / 1e3, log).toBeGreaterThan(190);
    expect(sim.events.map((e) => e.key), log).toContain('evt.offTargetOrbit');
  }, 60000);
});

// ---------------------------------------------------------------------------
// The configuration the application ships with
// ---------------------------------------------------------------------------

/**
 * `SetupPanel` initialises to soyuz21a + crew + baikonur + iss with an
 * untouched `DEFAULT_GUIDANCE`. That exact configuration is flown by
 * `default mission` above; this pins the parts of it that are the APPLICATION's
 * defaults rather than the mission's, so that a change to the panel's initial
 * state or to `DEFAULT_GUIDANCE` cannot quietly ship a first-load mission that
 * does not fly.
 */
describe('the shipped default mission', () => {
  it('is soyuz21a + crew + baikonur + iss on untouched library guidance, and reaches the target at the next launch window', () => {
    const cfg: MissionConfig = {
      vehicleId: 'soyuz21a', satelliteId: 'crew', siteId: 'baikonur', orbit: orbitById('iss'),
      launchTime: launchWindows(orbitById('iss'), siteById('baikonur'), LAUNCH_TIME, 1)[0].time,
      guidance: { ...DEFAULT_GUIDANCE },
      failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: 7150,
    };
    // Not `guidanceResolved`: the panel hands the library defaults over and the
    // simulation merges the vehicle's own program in. That merge is part of what
    // ships, so it is part of what is tested.
    expect(cfg.guidanceResolved).toBeUndefined();
    const sim = new Simulation(cfg, { headless: true });
    expect(sim.cfg.guidance.kickAngle, 'the R-7 program, not the library 2.5 deg').toBe(3);
    expect(sim.cfg.guidance.pitchProgram, 'and a crew’s stored pitch programme').toBe(vehicleById('soyuz21a').crewedProfile!.guidanceDefaults!.pitchProgram);
    let guard = 0;
    while (!sim.done && sim.state.t < 6 * 3600 && guard++ < 400000) sim.step(sim.suggestedDt());
    const log = sim.events.map((e) => `${Math.round(e.t)}:${e.key}`).join(' ');
    const keys = sim.events.map((e) => e.key);
    for (const k of ['evt.impact', 'evt.vehicleLost', 'evt.structuralFailure', 'evt.rangeSafety', 'evt.offTargetOrbit']) {
      expect(keys, log).not.toContain(k);
    }
    expect(keys, log).toContain('evt.targetOrbit');
    expect(sim.state.status, log).toBe('orbit');
    // A crewed launch is flown into the Soyuz MS insertion, 200 × 242 km above the
    // surface, with the cut-off near perigee (it was a circular parking orbit until 2026-10-01).
    expect([sim.plan.insertionAltitude, sim.plan.insertionApoapsis], log).toEqual([187e3, 229e3]);
  }, 60000);
});
