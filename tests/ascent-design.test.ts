import { describe, expect, it } from 'vitest';
import type { AscentDesign, MissionConfig, OrbitSpec, RecoveryPlan, VehicleSpec } from '../src/types';
import { missionDocument, missionFileText, parseMissionDocument, type MissionState } from '../src/config/mission-file';
import { GUIDANCE_FIELDS, vehicleGuidanceFigureValid } from '../src/config/validation';
import { designSettings } from '../src/config/designed-ascent';
import { remix } from '../src/design/remix';
import { BOOST_PATH, boostThrottleFor, CORE_LEFT, INSERTION_SOURCES, LOW_INSERTION, ONE_BURN_FIRST, ONE_BURN_RESERVE, OWN_LOW_INSERTION, parkingCutoff, TWO_BURN_INSERTION } from '../src/data/insertion-practice';
import * as practice from '../src/data/insertion-practice';
import { LAUNCH_AZIMUTHS, publishedAzimuth } from '../src/data/launch-azimuths';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { ALL_VEHICLES, designedVehicle, vehicleById } from '../src/data/vehicles';
import { designAscent, designedPitchOver, nearInsertion, owedTo } from '../src/physics/ascent-design';
import { autotune, flyToTarget } from '../src/physics/autotune';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { MU_EARTH, OMEGA_EARTH, R_EARTH } from '../src/physics/constants';
import { insertionTarget } from '../src/physics/explicit-guidance';
import { throttleAt } from '../src/physics/guidance';
import { launchWindows, planMission } from '../src/physics/mission';
import { Simulation } from '../src/physics/simulation';
import { cross, dot, norm, scale, sub, v3, type Vec3 } from '../src/physics/vec3';
import { NoseWatch } from './nose-swing';

/** A mission in the point mass, on the vehicle's own guidance. */
function mission(vehicleId: string, siteId: string, orbit: Partial<OrbitSpec>, payload: number, more: Partial<MissionConfig> = {}): MissionConfig {
  return {
    vehicleId, siteId, satelliteId: 'earthObs', orbit: { ...orbitById('custom'), raanMode: 'free', ...orbit },
    launchTime: new Date('2026-09-22T18:00:00Z'), payloadMassOverride: payload,
    guidance: guidanceForVehicle(vehicleById(vehicleId)), guidanceResolved: true, failure: { ...DEFAULT_FAILURE },
    boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 }, ...more,
  };
}
const sso = { perigee: 798e3, apogee: 798e3, inclination: 98.6 } as const;

/** The flight step by step to its insertion and the end of the tail-off. */
function toInsertion(cfg: MissionConfig, each?: (sim: Simulation) => void): Simulation {
  const sim = new Simulation(cfg, { headless: true, equations: false });
  while (!sim.done && sim.state.t < 2400 && !sim.events.some((e) => e.key === 'evt.parkingOrbit')) {
    sim.step(sim.suggestedDt());
    each?.(sim);
  }
  while (sim.vehicle.inTransient(sim.state.t)) sim.step(sim.suggestedDt());
  return sim;
}
/** The angle between the nose and the calm air's flow, rad. */
function offAirflow({ r, v, dir }: Simulation['state']): number {
  const air = sub(v, cross(v3(0, 0, OMEGA_EARTH), r));
  return Math.acos(Math.min(1, dot(dir, air) / norm(dir) / norm(air)));
}
const peg = { model: 'pointMass', wind: 'calm', seed: 1, explicitGuidance: { law: 'peg', cycleS: 4 } } as const;

describe('S20-LV: an ascent designed for its mission', () => {
  it('charges the cheapest two-burn transfer to the target', () => {
    const at = (perigee: number, apogee: number) => ({ periapsisAlt: perigee * 1e3, apoapsisAlt: apogee * 1e3 });
    expect(owedTo(at(500, 500), at(500, 500))).toBeCloseTo(0, 9);
    // 200 km circular to 500 km circular by Hohmann, worked by hand: 86.29 + 85.34 m/s
    expect(owedTo(at(200, 200), at(500, 500))).toBeCloseTo(171.63, 2);
    // from 200 × 500 km only the second of the two is owed, to the circle; and only the first, from the circle to it
    expect(owedTo(at(200, 500), at(500, 500))).toBeCloseTo(85.34, 2);
    expect(owedTo(at(200, 200), at(200, 500))).toBeCloseTo(86.29, 2);
    expect(owedTo(at(200, 500), at(200, 500))).toBeCloseTo(0, 9);
  });

  it('holds an insertion to 60 km at each apsis, 150 km in six-DOF', () => {
    const aimed = { periapsisAlt: 200e3, apoapsisAlt: 500e3 };
    for (const [dp, da] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const [rigid, limit] of [[false, 60e3], [true, 150e3]] as const) {
      const off = (by: number) => ({ periapsisAlt: aimed.periapsisAlt + dp * by, apoapsisAlt: aimed.apoapsisAlt + da * by });
      expect(nearInsertion(off(limit - 1), aimed, rigid)).toBe(true);
      expect(nearInsertion(off(limit + 1), aimed, rigid)).toBe(false);
    }
    // a parking orbit aimed at from its apogee is the same orbit
    expect(nearInsertion(aimed, { periapsisAlt: 500e3, apoapsisAlt: 200e3 }, false)).toBe(true);
    // the apogee of a high ellipse is held to 2 %, its perigee to no more than any
    const high = { periapsisAlt: 284e3, apoapsisAlt: 20650e3 };
    expect(nearInsertion({ ...high, apoapsisAlt: 20650e3 * 1.0199 }, high, false)).toBe(true);
    expect(nearInsertion({ ...high, apoapsisAlt: 20650e3 * 1.0201 }, high, false)).toBe(false);
    expect(nearInsertion({ ...high, periapsisAlt: 223e3 }, high, false)).toBe(false);
  });

  it('aims past the perigee of an ellipse, or at its apogee, on that ellipse', () => {
    const rp = R_EARTH + 284e3, ra = R_EARTH + 20650e3, a = (rp + ra) / 2, e = (ra - rp) / (ra + rp);
    for (const deg of [0, 10, 25]) {
      const nu = deg * Math.PI / 180, goal = insertionTarget(284e3, 20650e3, 1, nu);
      expect(goal.radius).toBeCloseTo(a * (1 - e * e) / (1 + e * Math.cos(nu)), 3);
      // the ellipse's energy and angular momentum there
      expect(goal.speed ** 2 / 2 - MU_EARTH / goal.radius).toBeCloseTo(-MU_EARTH / (2 * a), 2);
      expect(goal.radius * goal.speed * Math.cos(goal.gamma) / Math.sqrt(MU_EARTH * a * (1 - e * e))).toBeCloseTo(1, 9);
      if (deg) expect(goal.gamma).toBeGreaterThan(0); else expect(goal.gamma).toBe(0);
    }
    const down = insertionTarget(449e3, 370e3, 1), rc = R_EARTH + 449e3;
    expect(down).toMatchObject({ radius: rc, gamma: 0 });
    expect(down.speed).toBeLessThan(Math.sqrt(MU_EARTH / rc));
    expect(1 / (2 / rc - down.speed ** 2 / MU_EARTH)).toBeCloseTo(R_EARTH + 409.5e3, 3);
  });

  it('keeps the published practice with its vehicles and their sources', () => {
    for (const [name, sources] of Object.entries(INSERTION_SOURCES)) {
      expect(Object.keys(sources).sort(), name).toEqual(Object.keys(practice[name as keyof typeof INSERTION_SOURCES]).sort());
      for (const [id, source] of Object.entries(sources)) {
        expect(ALL_VEHICLES.some((v) => v.id === id), id).toBe(true);
        expect(source.length, id).toBeGreaterThan(40);
      }
    }
    // a Falcon parks low and rises, never above the target's perigee; the Japanese vehicles park above it; any other at it
    expect([parkingCutoff('falcon9', 244e3), parkingCutoff('falcon9', 150e3), parkingCutoff('h2a202', 250e3), parkingCutoff('h3', 370e3), parkingCutoff('pslvxl', 284e3)])
      .toEqual([160e3, 150e3, 280e3, 449e3, 284e3]);
    for (const { altitudes } of Object.values(LOW_INSERTION)) expect([...altitudes].sort((a, b) => b - a)).toEqual(altitudes);
    // each remainder tried after another leaves less
    for (const { share, less = [] } of Object.values(CORE_LEFT)) expect([...new Set([share, ...less])].sort((a, b) => b - a)).toEqual([share, ...less]);
  });

  it('ends the first burn of a flight on its own guidance where its operator does, and nowhere else', () => {
    for (const id of Object.keys(OWN_LOW_INSERTION)) expect(LOW_INSERTION[id], id).toBeDefined();
    const km = (vehicleId: string, orbit: Partial<OrbitSpec>, payload: number, more: Partial<MissionConfig> = {}) =>
      planMission(mission(vehicleId, 'cape', orbit, payload, more), siteById('cape'), vehicleById(vehicleId)).insertionAltitude / 1e3;
    const circle = (altitude: number) => ({ perigee: altitude * 1e3, apogee: altitude * 1e3, inclination: 53 });
    const pad: RecoveryPlan = { core: { kind: 'landingZone', zoneId: 'lz1' } }, ship: RecoveryPlan = { core: { kind: 'droneShip' } };
    const high = { perigee: 1200e3, apogee: 20200e3, inclination: 55 };
    // a heavy payload to a circle of 260 to 300 km, straight in below that, and the way to an orbit with both ends high
    expect([km('falcon9', circle(290), 16000), km('falcon9', circle(250), 16000), km('falcon9', high, 4000)]).toEqual([135, 250, 160]);
    expect(km('falcon9', circle(290), 16000, { boosterRecovery: true, recoveryPlan: ship })).toBe(135);
    // from 12 t on, which the next test gives the reason for
    expect([km('falcon9', circle(290), 11.9e3), km('falcon9', circle(290), 12e3)]).toEqual([290, 135]);
    // as before: a light payload to 290 km, a booster that flies back to its pad, a higher circle, a transfer orbit, a design, another vehicle
    expect(km('falcon9', circle(290), 5000)).toBe(290);
    expect(km('falcon9', high, 4000, { boosterRecovery: true, recoveryPlan: pad })).toBe(200);
    expect(km('falcon9', circle(550), 9000)).toBe(200);
    expect(km('falcon9', { perigee: 250e3, apogee: 35786e3, inclination: 28.6 }, 4000)).toBe(250);
    expect(km('falcon9', high, 4000, { guidance: { ...guidanceForVehicle(vehicleById('falcon9')), design: { handoverQ: 500 } } })).toBe(200);
    expect(km('atlasv551', high, 4000)).toBe(200);
    // a copy flies the rule; a remix with other stages, on which the 12 t were not measured, keeps the plan's own height
    const f9 = vehicleById('falcon9'), at285 = (spec: VehicleSpec) =>
      planMission({ ...mission('falcon9', 'cape', circle(285), 17000), vehicleId: spec.id, vehicleSpec: spec }, siteById('cape'), spec).insertionAltitude / 1e3;
    expect([at285(remix(f9, [], 'f9-copy', 'F9').spec), at285(remix(f9, [{ op: 'stretch', target: { stage: 0 }, factor: 0.8 }], 'f9-short', 'F9').spec)]).toEqual([135, 285]);
    // and so does a copy whose file writes its keys in another order
    const turned = (x: unknown): unknown => Array.isArray(x) ? x.map(turned) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, turned(v)])) : x;
    expect(at285(turned(remix(f9, [], 'f9-copy', 'F9').spec) as VehicleSpec)).toBe(135);
  });

  it('sends a payload low before the straight climb runs the stage dry', () => {
    /** The propellant left in the second stage, kg, once the flight is on its orbit, or after 6 100 s. */
    const left = (perigee: number, apogee: number, inclination: number, payload: number, parkingAltitude = 0): { onTarget: boolean; kg: number } => {
      const cfg = mission('falcon9', 'vandenberg', { perigee: perigee * 1e3, apogee: apogee * 1e3, inclination }, payload, { boosterRecovery: true, recoveryPlan: { core: { kind: 'droneShip' } } });
      cfg.guidance = { ...cfg.guidance, parkingAltitude };
      const sim = new Simulation(cfg, { headless: true, equations: false });
      while (!sim.done && sim.state.t < 6100) sim.step(sim.suggestedDt());
      return { onTarget: sim.events.some((e) => e.key === 'evt.targetOrbit'), kg: sim.vehicle.stages[1].propellant };
    };
    // the hardest circle of the rule: 300 km at the end of Vandenberg's corridor, the booster on a drone ship. A payload just under the floor gets there
    // straight in (246 kg left); half a tonne above the floor the stage runs dry
    const under = left(300, 300, 112.4, 11.9e3);
    expect(under.onTarget).toBe(true);
    expect(under.kg).toBeGreaterThan(150);
    const over = left(300, 300, 112.4, 12.5e3, 300e3);
    expect(over.onTarget).toBe(false);
    expect(over.kg).toBeLessThan(100); // what a dry stage cannot burn
    // through the low orbit it gets there with tonnes to spare, and so do 13.5 t to a Starlink's circle, which fell back
    for (const low of [left(300, 300, 112.4, 12.5e3), left(285, 293, 97.6, 13.5e3)]) {
      expect(low.onTarget).toBe(true);
      expect(low.kg).toBeGreaterThan(1500);
    }
  }, 60_000);

  it('knows the published azimuths, inside their inclinations only', () => {
    expect(publishedAzimuth('sriharikota', 'pslvxl', 97.5)).toBe(140);
    expect(publishedAzimuth('sriharikota', 'pslvxl', 45)).toBeUndefined();
    expect(publishedAzimuth('kourou', 'pslvxl', 97.5)).toBeUndefined();
    for (const row of LAUNCH_AZIMUTHS) {
      expect(siteById(row.siteId).id).toBe(row.siteId);
      expect(ALL_VEHICLES.some((v) => v.id === row.vehicleId), row.vehicleId).toBe(true);
      expect(row.source).toMatch(/^https:/);
      expect(row.inclination[0]).toBeLessThan(row.inclination[1]);
    }
    // a vehicle's rows on one site never overlap
    for (const a of LAUNCH_AZIMUTHS) for (const b of LAUNCH_AZIMUTHS) {
      if (a !== b && a.siteId === b.siteId && a.vehicleId === b.vehicleId) expect(a.inclination[1] <= b.inclination[0] || b.inclination[1] <= a.inclination[0]).toBe(true);
    }
  });

  it('is a figure a mission file may carry only when well formed', () => {
    const valid = (v: unknown) => vehicleGuidanceFigureValid('design', v);
    expect(valid({ handoverQ: 500 })).toBe(true);
    expect(valid({ handoverQ: 500, direct: true, parking: true, throttle: 0.85, coastS: 60, cutoffAnomalyDeg: 20, coreLeft: 0.068, azimuthDeg: 140 })).toBe(true);
    for (const bad of [undefined, null, [], 'x', {}, { handoverQ: 0 }, { handoverQ: NaN }, { handoverQ: 500, direct: 1 }, { handoverQ: 500, parking: 1 }, { handoverQ: 500, throttle: 1.1 }, { handoverQ: 500, throttle: 0 }, { handoverQ: 500, coastS: -1 },
      { handoverQ: 500, coastS: 601 }, { handoverQ: 500, cutoffAnomalyDeg: 91 }, { handoverQ: 500, coreLeft: 0.6 }, { handoverQ: 500, azimuthDeg: 361 }, { handoverQ: 500, extra: 1 }]) expect(valid(bad), JSON.stringify(bad)).toBe(false);
  });

  it('goes through a mission file whole, and a malformed one is dropped', () => {
    const state: MissionState = {
      vehicleId: 'h2a202', satelliteId: 'earthObs', siteId: 'tanegashima', orbitId: 'sso', orbit: { ...orbitById('sso') },
      launchTime: new Date('2026-09-25T00:00:00Z'), failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMass: 3500,
      dynamics: { model: 'pointMass', wind: 'calm', seed: 1 },
      guidanceOverrides: { kickAngle: 1.65, design: { handoverQ: 500, direct: true, azimuthDeg: 110 } },
    };
    const back = (s: MissionState) => parseMissionDocument(JSON.parse(missionFileText(missionDocument(s))), { ...state, guidanceOverrides: {} });
    expect(back(state).issues).toEqual([]);
    expect(back(state).state.guidanceOverrides).toEqual(state.guidanceOverrides);
    const bad = back({ ...state, guidanceOverrides: { kickAngle: 1.65, design: { handoverQ: -5 } } });
    expect(bad.issues.length).toBeGreaterThan(0);
    expect(bad.state.guidanceOverrides).toEqual({ kickAngle: 1.65 });
  });

  it('keeps a design\'s throttle by time and its nose above the airflow in a mission file, and only well-formed ones', () => {
    const ok = (more: Record<string, unknown>): boolean => vehicleGuidanceFigureValid('design', { handoverQ: 500, ...more });
    const points = [[46, 1], [50, 0.78], [55, 0.78], [61, 0.94]];
    expect(ok({ boostThrottle: points, noseUp: { deg: 8, belowQ: 12e3 } })).toBe(true);
    for (const boostThrottle of [[], 0.8, [[46, 1], [46, 0.8]], [[50, 1], [46, 0.8]], [[46, 1.1]], [[46, 0.1]], [[-1, 1]], [[46]], [[46, NaN]], Array.from({ length: 21 }, (_, i) => [i, 1])]) {
      expect(ok({ boostThrottle }), JSON.stringify(boostThrottle)).toBe(false);
    }
    const turn = [[100, 85.5], [180, 79.1], [2303, 25.9]];
    expect(ok({ turnPitch: turn })).toBe(true);
    for (const turnPitch of [[], 45, [[100, 85], [100, 80]], [[180, 80], [100, 85]], [[-1, 85]], [[7000, 20]], [[100, 91]], [[100, -11]], [[100]], [[100, NaN]], Array.from({ length: 61 }, (_, i) => [i, 45])]) {
      expect(ok({ turnPitch }), JSON.stringify(turnPitch)).toBe(false);
    }
    expect(ok({ boostMaxAccel: 37.3, recoveryLeft: 0.076, noseDown: true })).toBe(true);
    expect(ok({ noseDown: 6 })).toBe(false);
    for (const boostMaxAccel of [14, 101, '37', NaN]) expect(ok({ boostMaxAccel }), String(boostMaxAccel)).toBe(false);
    for (const recoveryLeft of [-0.1, 0.6, '0.1', NaN]) expect(ok({ recoveryLeft }), String(recoveryLeft)).toBe(false);
    for (const noseUp of [8, null, [], { deg: 8 }, { belowQ: 12e3 }, { deg: -1, belowQ: 12e3 }, { deg: 21, belowQ: 12e3 }, { deg: 8, belowQ: 50e3 }, { deg: 8, belowQ: 12e3, more: 1 }]) {
      expect(ok({ noseUp }), JSON.stringify(noseUp)).toBe(false);
    }
  });

  it('lights the last stage after the coast and touches no other', () => {
    const v = vehicleById('pslvxl'), c = designedVehicle(v, { handoverQ: 500, coastS: 60 });
    expect(designedVehicle(v, undefined)).toBe(v);
    expect(c.stages[3].ignitionDelay).toBe(60);
    expect(c.stages.slice(0, 3)).toEqual(v.stages.slice(0, 3));
    expect(v.stages[3].ignitionDelay).not.toBe(60);
  });

  it('carries what the published cut-off leaves of the first stage\'s load, at the same mass', () => {
    const v = vehicleById('h3'), c = designedVehicle(v, { handoverQ: 500, coreLeft: 0.068 }), core = v.stages[0];
    expect(c.stages[0].propellantMass).toBeCloseTo(0.932 * core.propellantMass, 6);
    expect(c.stages[0].propellantMass + c.stages[0].dryMass).toBeCloseTo(core.propellantMass + core.dryMass, 6);
    expect(c.stages[1]).toEqual(v.stages[1]);
    // the plans cut it off at T+298 to 303 s
    const cfg = mission('h3', 'tanegashima', { perigee: 675e3, apogee: 675e3, inclination: 98.1 }, 2675, { dynamics: peg });
    const sim = new Simulation({ ...cfg, guidance: { ...cfg.guidance, design: { handoverQ: 500, coreLeft: CORE_LEFT.h3.share } } }, { headless: true, equations: false });
    while (!sim.done && !sim.events.some((e) => e.key === 'evt.meco')) sim.step(sim.suggestedDt());
    expect(sim.state.t).toBeGreaterThan(297);
    expect(sim.state.t).toBeLessThan(304);
  });

  it('coasts before the last stage in the flight itself', () => {
    const cfg = mission('pslvxl', 'sriharikota', { perigee: 520e3, apogee: 520e3, inclination: 97.5 }, 1700, { dynamics: peg });
    const lit = (coastS: number) => {
      const sim = new Simulation({ ...cfg, guidance: { ...cfg.guidance, kickAngle: 14, maxTurnRate: 1, design: { handoverQ: 500, coastS, azimuthDeg: 140 } } }, { headless: true, equations: false });
      let parted = 0;
      while (!sim.done && sim.state.t < 2400 && !(sim.vehicle.activeIndex === 3 && sim.state.thrust > 0)) {
        sim.step(sim.suggestedDt());
        if (!parted && sim.vehicle.activeIndex === 3) parted = sim.state.t;
      }
      return sim.state.t - parted;
    };
    expect(lit(60) - lit(3)).toBeGreaterThan(56);
    expect(lit(60) - lit(3)).toBeLessThan(58);
  }, 60_000);

  it('ends a burn straight to the target on the orbit\'s energy (rule B)', () => {
    const cfg = mission('falcon9', 'cape', { perigee: 500e3, apogee: 500e3, inclination: 51.6 }, 5000, { dynamics: peg });
    const fly = (direct?: boolean) => toInsertion({ ...cfg, guidance: { ...cfg.guidance, kickAngle: 2.5, maxTurnRate: 1, parkingAltitude: 500e3, design: { handoverQ: 500, ...(direct ? { direct } : {}) } } }).state;
    const straight = fly(true), ordinary = fly();
    expect(straight.elements.periapsisAlt).toBeGreaterThan(490e3);
    // the ordinary rules read the apoapsis past the target as a runaway: they stop the engine, coast up and light it again
    expect(ordinary.t - straight.t).toBeGreaterThan(200);
  }, 60_000);

  it.each([
    ['h2a202', 'tanegashima', 250e3, 30.4, 10000, 7.83, { azimuthDeg: 93 }],
    ['pslvxl', 'sriharikota', 520e3, 97.5, 1700, 14, { coastS: 3, azimuthDeg: 140 }],
  ] as const)('puts the middle of the orbit it is judged on at the target: %s to %d m', (id, site, height, inclination, payload, kickAngle, more) => {
    const cfg = mission(id, site, { perigee: height, apogee: height, inclination }, payload, { dynamics: peg });
    const sim = toInsertion({ ...cfg, guidance: { ...cfg.guidance, kickAngle, kickDuration: Math.max(8, kickAngle), maxTurnRate: 1, parkingAltitude: height, design: { handoverQ: 500, direct: true, ...more } } });
    // cut off on the conic of the instant, H-IIA's perfect 250 km circle was 238 × 250 km in the field, off target
    const { periapsisAlt, apoapsisAlt } = sim.burns.judgedElements(sim.state.elements);
    expect(Math.abs((periapsisAlt + apoapsisAlt) / 2 - height)).toBeLessThan(1e3);
    expect(apoapsisAlt - periapsisAlt).toBeLessThan(8e3);
  }, 60_000);

  it('cuts off on the orbit the vehicle knows it is in, not on the true one', () => {
    const cfg = mission('h2a202', 'tanegashima', { perigee: 250e3, apogee: 250e3, inclination: 30.4 }, 10_000, { dynamics: peg });
    const guidance = { ...cfg.guidance, kickAngle: 7.83, kickDuration: 8, maxTurnRate: 1, parkingAltitude: 250e3, design: { handoverQ: 500, direct: true } };
    /** The middle of the true orbit where the vehicle takes its speed for `error` m/s more than it is. */
    const middle = (error: number): number => {
      const believed = (v: Vec3): Vec3 => scale(v, 1 + error / norm(v));
      let set = false;
      const sim = toInsertion({ ...cfg, guidance }, (s) => {
        if (set) return;
        set = true;
        const known = s.knownState.bind(s);
        s.knownState = () => { const k = known(); return { ...k, v: believed(k.v) }; };
        (s as unknown as { navigationEnd: (r: Vec3, v: Vec3, dir: Vec3) => object }).navigationEnd = (r, v, dir) => ({ r, v: believed(v), dir });
      });
      const { periapsisAlt, apoapsisAlt } = sim.burns.judgedElements(sim.state.elements);
      return (periapsisAlt + apoapsisAlt) / 2;
    };
    const right = middle(0), early = middle(5), late = middle(-5);
    // 5 m/s of a circle at 250 km are 8.6 km of its mean height
    expect(right - early).toBeGreaterThan(5e3);
    expect(right - early).toBeLessThan(12e3);
    expect(late - right).toBeGreaterThan(5e3);
    expect(late - right).toBeLessThan(12e3);
  }, 120_000);

  it('reads the published azimuth by the target\'s inclination, and turns no faster than 1 deg/s', () => {
    // a transfer at 28.5 deg: the site cannot launch under 30.4 deg, and the azimuth published for such a transfer is 96
    const out = designAscent(mission('h2a202', 'tanegashima', { perigee: 250e3, apogee: 35786e3, inclination: 28.5 }, 4000));
    const own = guidanceForVehicle(vehicleById('h2a202'));
    expect(out.config!.guidance.design).toEqual({ handoverQ: 500, direct: true, parking: true, azimuthDeg: 96 });
    expect(out.best!.published).toBe(true);
    // a transfer is flown to its end once, for the best only
    expect(out.best!.onTarget).toBe(true);
    // it parks low and near circular first, cut off 30 km above the target's perigee, as H-IIA does, where the vehicle's own guidance aims part of the way up
    const plan = (guidance: MissionConfig['guidance']) => planMission({ ...out.config!, guidance }, siteById('tanegashima'), vehicleById('h2a202'));
    expect(plan(out.config!.guidance)).toMatchObject({ insertionAltitude: 280e3, insertionApoapsis: 250e3 });
    expect(plan(own).insertionApoapsis).toBeGreaterThan(1500e3);
    expect(plan(out.config!.guidance).burns.length).toBeGreaterThan(0);
    expect(out.best!.apogee - out.best!.perigee).toBeLessThan(60e3);
    // a transfer is not flown to its end, and the low way is not tried after it
    expect(out.candidates.every((c) => c.direct)).toBe(true);
    expect(out.config!.guidance).toMatchObject(designedPitchOver(own, out.best!.kickAngle));
    expect(designedPitchOver(own, 24)).toEqual({ kickAngle: 24, kickDuration: 24, maxTurnRate: 1 });
    // PSLV's flights show twice that
    expect(designedPitchOver(own, 24, 'pslvxl')).toEqual({ kickAngle: 24, kickDuration: Math.max(own.kickDuration, 12), maxTurnRate: 2 });
    expect(designedPitchOver(own, 2).kickDuration).toBe(own.kickDuration);
  }, 120_000);

  it('goes straight to an ellipse, for the nominal flight whatever the mission disperses', () => {
    const cfg = mission('falcon9', 'cape', { perigee: 350e3, apogee: 1000e3, inclination: 51.6 }, 5000,
      { dynamics: { model: 'pointMass', wind: 'calm', seed: 1, dispersion: { seed: 1, run: 3 } } });
    const out = designAscent(cfg);
    expect(out.best).toMatchObject({ direct: true, onTarget: true });
    expect(Math.abs(out.best!.perigee - 350e3)).toBeLessThan(60e3);
    expect(Math.abs(out.best!.apogee - 1000e3)).toBeLessThan(60e3);
    const { dispersion, ...nominal } = out.config!.dynamics!;
    expect(dispersion).toEqual({ seed: 1, run: 3 });
    expect(toInsertion({ ...out.config!, dynamics: nominal }).state.elements.periapsisAlt).toBeCloseTo(out.best!.perigee, 6);
    expect(Math.abs(toInsertion(out.config!).state.elements.periapsisAlt - out.best!.perigee)).toBeGreaterThan(1);
  }, 120_000);

  it('leaves on the published azimuth, and on one the mission names before it', () => {
    const cfg = mission('h2a202', 'tanegashima', sso, 3500), site = siteById('tanegashima'), v = vehicleById('h2a202');
    const azimuth = (c: MissionConfig) => planMission(c, site, v).azimuthInertial * 180 / Math.PI;
    const designed = { ...cfg, guidance: { ...cfg.guidance, design: { handoverQ: 500, azimuthDeg: 110 } } };
    expect(azimuth(cfg)).toBeGreaterThan(185);
    expect(azimuth(designed)).toBeCloseTo(110, 9);
    expect(azimuth({ ...designed, orbit: { ...designed.orbit, flightAzimuth: 100 } })).toBeCloseTo(100, 9);
  });

  it('refuses a mission that comes back down and one that flies published guidance', () => {
    const soyuz = designAscent(mission('soyuz21a', 'baikonur', { perigee: 420e3, apogee: 420e3, inclination: 51.6 }, 7000));
    expect(soyuz).toMatchObject({ config: null, best: null, reason: 'published', candidates: [] });
    const hop = designAscent(mission('falcon9', 'cape', { perigee: -100e3, apogee: 200e3, inclination: 28.6, suborbital: true }, 5000));
    expect(hop).toMatchObject({ config: null, reason: 'suborbital' });
  });

  it('gives a light payload one long throttled burn where its operator flies one, and two burns to one that leaves no reserve', () => {
    expect([...Object.keys(TWO_BURN_INSERTION), ...Object.keys(ONE_BURN_FIRST)].every((id) => vehicleById(id) !== undefined)).toBe(true);
    const circle = { perigee: 500e3, apogee: 500e3, inclination: 51.6 } as const;
    const light = designAscent(mission('falcon9', 'vandenberg', { ...circle, inclination: 97.4 }, 3000));
    expect(light.best).toMatchObject({ direct: true, onTarget: true });
    expect(light.best!.reserve).toBeGreaterThan(ONE_BURN_RESERVE);
    expect(light.config!.guidance.design!.throttle).toBe(light.best!.throttle);
    // every throttle was tried, and the one kept left the most
    expect(new Set(light.candidates.map((c) => c.throttle))).toEqual(new Set([1, 0.92, 0.85, 0.78, 0.7]));
    const kept = light.candidates.find((c) => c.reason === 'ok' && c.kickAngle === light.best!.kickAngle && c.throttle === light.best!.throttle)!;
    expect(kept.mass).toBe(Math.max(...light.candidates.filter((c) => c.reason === 'ok').map((c) => c.mass)));
    // off the poles its flights take two burns however light: CHORUS and Globalstar-2R
    expect(designAscent(mission('falcon9', 'cape', circle, 3000)).best).toMatchObject({ direct: false, onTarget: true });
    const heavy = designAscent(mission('falcon9', 'cape', circle, 17000));
    expect(heavy.best).toMatchObject({ direct: false, onTarget: true });
    expect(heavy.best!.throttle).toBeUndefined();
    expect(heavy.candidates.every((c) => !c.direct || c.reason !== 'ok' || c.reserve < ONE_BURN_RESERVE)).toBe(true);
    expect(heavy.best!.perigee).toBeLessThan(185e3);
    expect(Math.abs(heavy.best!.apogee - 500e3)).toBeLessThan(20e3);
  }, 120_000);

  it('sends a payload heavier than any that took one burn up in two, whatever it would leave, unless the target is the low orbit itself', () => {
    const at = (altitude: number) => designAscent(mission('falcon9', 'ksc39a', { perigee: altitude, apogee: altitude, inclination: 51.6 }, 12000));
    const high = at(450e3);
    expect(high.best).toMatchObject({ direct: false, onTarget: true });
    expect(high.candidates.every((c) => !c.direct)).toBe(true);
    expect(at(200e3).best).toMatchObject({ direct: true, onTarget: true });
  }, 120_000);

  it('gives way to the vehicle\'s own guidance on a transfer only that one ends on', () => {
    // TESS: 362 kg to 199 x 269,529 km
    const out = designAscent(mission('falcon9', 'cape', { perigee: 199e3, apogee: 269529e3, inclination: 28.5 }, 362));
    expect(out).toMatchObject({ config: null, best: null, reason: 'ownReaches' });
    expect(out.candidates.length).toBeGreaterThan(0);
  }, 120_000);

  it('parks Falcon 9 at 160 km between its two burns, and at 135 km on the way to a circle below 300 km', () => {
    const { best, config } = designAscent(mission('falcon9', 'vandenberg', { perigee: 625e3, apogee: 625e3, inclination: 86.7 }, 9600));
    expect(best).toMatchObject({ direct: false, lowAltitude: 160e3, onTarget: true });
    expect(Math.abs(best!.perigee - 160e3)).toBeLessThan(2e3);
    expect(config!.guidance.parkingAltitude).toBe(160e3);
    const low = designAscent(mission('falcon9', 'cape', { perigee: 285e3, apogee: 293e3, inclination: 43 }, 16700, { satelliteId: 'starlink', boosterRecovery: true, recoveryPlan: { core: { kind: 'droneShip' } } }));
    expect(low.best).toMatchObject({ direct: false, lowAltitude: 135e3, published: true, onTarget: true });
    // below the 140 km floor of other flights, and an orbit all the same: it is where the flight means to be (`insertionFloor`)
    const sim = new Simulation(low.config!, { headless: true, equations: false });
    while (!sim.done && sim.state.t < 600) sim.step(sim.suggestedDt());
    const at = (key: string) => sim.events.find((e) => e.key === key);
    expect(Number(at('evt.parkingOrbit')?.params!.pe)).toBeGreaterThan(131);
    expect(Number(at('evt.parkingOrbit')?.params!.pe)).toBeLessThan(137);
    // and its times are the flights': the first cut-off at T+144 to 147 s, the fairing at T+174 to 179, the second cut-off at T+519 to 530 s (S20-LV §18)
    expect(Math.abs(at('evt.meco')!.t - 145.5)).toBeLessThan(2);
    expect(Math.abs(at('evt.fairingSep')!.t - 176.5)).toBeLessThan(2.5);
    expect(Math.abs(at('evt.seco')!.t - 522)).toBeLessThan(5);
  }, 120_000);

  it('takes Falcon 9 out of the atmosphere on the path its flights share, a steeper one with the booster on its way back to land', () => {
    // the overlay's height is 5.4 s late: 37.7 and 43.4 km at T+117 s (S20-LV §18)
    const heightAt = (payload: number, plan?: RecoveryPlan): number => {
      const { best, config } = designAscent(mission('falcon9', 'cape', { perigee: 520e3, apogee: 520e3, inclination: 53 }, payload, plan ? { boosterRecovery: true, recoveryPlan: plan } : {}));
      expect(best).toMatchObject({ published: true, onTarget: true });
      const sim = new Simulation(config!, { headless: true, equations: false });
      while (sim.state.t < 117) sim.step(Math.min(sim.suggestedDt(), Math.max(1e-6, 117 - sim.state.t)));
      return sim.state.altitude;
    };
    const ship: RecoveryPlan = { core: { kind: 'droneShip' } }, land: RecoveryPlan = { core: { kind: 'landingZone', zoneId: 'lz1' } };
    for (const [payload, plan, height] of [[4000, ship, 37.7e3], [15000, ship, 37.7e3], [3000, land, 43.4e3]] as const) expect(Math.abs(heightAt(payload, plan) - height)).toBeLessThan(300);
  }, 120_000);

  it('makes up Falcon 9\'s lost engine with the other eight, and still parks its heaviest payload for a drone ship', () => {
    const { best, config } = designAscent(mission('falcon9', 'cape', { perigee: 500e3, apogee: 500e3, inclination: 28.5 }, 16500, { boosterRecovery: true, recoveryPlan: { core: { kind: 'droneShip' } } }));
    expect(best).toMatchObject({ published: true, onTarget: true });
    const thrustAt = new Map<boolean, number>(), shares = new Map<boolean, number>();
    for (const out of [false, true]) {
      const sim = new Simulation({ ...config!, failure: out ? { mode: 'engineOut', time: 40, stage: 0 } : { ...DEFAULT_FAILURE } }, { headless: true, equations: false });
      const at = (key: string) => sim.events.find((e) => e.key === key);
      while (!sim.done && !at('evt.parkingOrbit') && sim.state.t < 700) {
        sim.step(sim.suggestedDt());
        if (!shares.has(out) && sim.state.t >= 54.5) { shares.set(out, sim.state.throttle); thrustAt.set(out, sim.state.thrust); }
      }
      expect(at('evt.engineOut') !== undefined).toBe(out);
      expect(Number(at('evt.parkingOrbit')?.params!.pe), out ? 'eight engines' : 'nine engines').toBeGreaterThan(155);
    }
    // in the throttle bucket the eight carry what the nine would have
    expect(shares.get(true)! / shares.get(false)!).toBeCloseTo(9 / 8, 2);
    expect(thrustAt.get(true)! / thrustAt.get(false)!).toBeCloseTo(1, 1);
  }, 120_000);

  /** A design flown in the given dynamics: the height at T+140 s, whether the flight lived to T+175 s, and how far the nose turned after the cut-off, deg. */
  const flownTurn = (config: MissionConfig, design: AscentDesign, dynamics: MissionConfig['dynamics']) => {
    const sim = new Simulation({ ...config, guidance: { ...config.guidance, design }, dynamics }, { headless: true, equations: false });
    let height = 0, turned = 0, before: Vec3 | undefined;
    while (!sim.done && sim.state.status !== 'failed' && sim.state.t < 175) {
      sim.step(sim.suggestedDt());
      if (sim.state.t < 140) height = sim.state.altitude;
      if (!sim.events.some((e) => e.key === 'evt.meco')) continue;
      if (before) turned += Math.acos(Math.min(1, dot(before, sim.state.dir))) * 180 / Math.PI;
      before = { ...sim.state.dir };
    }
    return { height, turned, lived: sim.state.status !== 'failed' };
  };
  /** The design as found, which stores its nominal flight's turn, and the same one with its gravity turn left free. */
  const storedAndFree = (cfg: MissionConfig) => {
    const { config } = designAscent(cfg), design = config!.guidance.design!, { turnPitch, ...free } = design;
    expect(turnPitch!.length).toBeGreaterThan(15);
    expect(vehicleGuidanceFigureValid('design', design)).toBe(true);
    // the nominal flight is the one it was read from
    expect(Math.abs(flownTurn(config!, design, config!.dynamics).height - flownTurn(config!, free, config!.dynamics).height)).toBeLessThan(400);
    return { config: config!, design, free };
  };
  /** A draw of a Monte Carlo set, in six-DOF as the app flies it. */
  const drawnRun = (config: MissionConfig, seed: number, run: number) => ({ ...config.dynamics!, model: 'sixDof' as const, wind: 'calm' as const, seed: 20260919, dispersion: { seed, run } });

  it('flies Falcon 9\'s turn by the nominal flight\'s pitch at its speed, so that other air than the one searched in does not turn it over', () => {
    const { config, design, free } = storedAndFree(mission('falcon9', 'cape', { perigee: 500e3, apogee: 500e3, inclination: 28.5 }, 5000, { boosterRecovery: true, recoveryPlan: { core: { kind: 'droneShip' } } }));
    // a draw that breaks the free turn up after staging (S20-LV §19)
    const drawn = drawnRun(config, 7, 1), held = flownTurn(config, design, drawn), loose = flownTurn(config, free, drawn);
    expect(held.lived).toBe(true);
    expect(held.turned).toBeLessThan(20);
    expect(loose.lived && loose.turned < 60).toBe(false);
  }, 120_000);

  it('flies Electron\'s turn so too: a wind from behind takes the free turn down below 40 km at T+140 s, and it breaks up', () => {
    const { config, design, free } = storedAndFree(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 100));
    const nominal = flownTurn(config, design, config.dynamics), drawn = drawnRun(config, 1, 1), held = flownTurn(config, design, drawn), loose = flownTurn(config, free, drawn);
    expect(held.lived).toBe(true);
    expect(Math.abs(held.height - nominal.height)).toBeLessThan(5e3);
    expect(loose.lived).toBe(false);
    expect(loose.height).toBeLessThan(40e3);
    // into a head wind the velocity over the ground does not turn by the pitch-over's angle until the flight is 14 km too high: the pitch-over ends at the turn's first speed
    expect(Math.abs(flownTurn(config, design, drawnRun(config, 1, 6)).height - nominal.height)).toBeLessThan(5e3);
  }, 120_000);

  it('lets Electron\'s nose go in the airflow: no engine steers it from the cut-off to the second stage, and 3.5° off it the air swung it through 27°', () => {
    const { config } = designAscent(mission('electron', 'mahia', { perigee: 585e3, apogee: 585e3, inclination: 97.55 }, 50));
    const rigid: MissionConfig = { ...config!, dynamics: { ...config!.dynamics!, model: 'sixDof' } }, sim = new Simulation(rigid, { headless: true, equations: false });
    while (!sim.events.some((e) => e.key === 'evt.meco')) sim.step(sim.suggestedDt());
    expect(sim.state.q).toBeGreaterThan(100);
    expect(offAirflow(sim.state) * 180 / Math.PI).toBeLessThan(1.5);
    // up from the airflow to the second stage's own pitch, once: 54° in all before
    const flown = flownTurn(config!, config!.guidance.design!, rigid.dynamics);
    expect(flown.lived).toBe(true);
    expect(flown.turned).toBeLessThan(18);
  }, 120_000);

  it('finds the ascent of a vehicle that stores its turn in still air, and flies it in the mission\'s wind', () => {
    // eastward from Wallops the reference wind blows from behind. Only the six-DOF feels it: searched in it, this mission had no ascent, and CubeSats of the same mass one that fell to 43 km and turned over after staging
    const { config, best } = designAscent(mission('electron', 'wallops', { perigee: 500e3, apogee: 500e3, inclination: 50 }, 150, { dynamics: { model: 'sixDof', wind: 'crosswind', seed: 1 } }));
    expect(best).toMatchObject({ reason: 'ok' });
    expect(best!.spare).toBeGreaterThan(100);
    expect(config!.dynamics!.wind).toBe('crosswind');
    expect(config!.guidance.design!.turnPitch!.length).toBeGreaterThan(20);
    const windy = flownTurn(config!, config!.guidance.design!, config!.dynamics), still = flownTurn(config!, config!.guidance.design!, { ...config!.dynamics!, wind: 'calm' });
    expect(windy.lived).toBe(true);
    expect(windy.turned).toBeLessThan(18);
    expect(Math.abs(windy.height - still.height)).toBeLessThan(3e3);
  }, 300_000);

  it('leaves in Electron\'s first stage what lets the second reach the orbit by itself with 100 m/s to spare, and stores the turn where the first remainders do not', () => {
    // with 5 % left the second stage carries 150 kg there alone, but not 180: the kick stage would have to end the climb
    const heavy = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 180));
    expect(heavy.best).toMatchObject({ onTarget: true, reserve: 1 });
    expect(heavy.best!.spare).toBeGreaterThan(100);
    expect(heavy.config!.guidance.design!.coreLeft).toBeLessThan(CORE_LEFT.electron.share);
    // with 7 % left the second stage ran dry on the way up, the insertion ended at 579 km for 700, and the turn was not stored
    const high = designAscent(mission('electron', 'mahia', { perigee: 700e3, apogee: 700e3, inclination: 98.2 }, 150));
    expect(high.best).toMatchObject({ onTarget: true, reason: 'ok' });
    expect(high.config!.guidance.design!.turnPitch!.length).toBeGreaterThan(20);
  }, 120_000);

  it('ends the pitch-over at the stored turn\'s first speed, where a wind keeps the flight from leaning as far as it asks', () => {
    // westward out of Vandenberg: in shear the lean comes some 10 m/s after the nominal flight had it
    const { config } = designAscent(mission('falcon9', 'vandenberg', { perigee: 500e3, apogee: 500e3, inclination: 140 }, 2000)), first = config!.guidance.design!.turnPitch![0][0];
    const sim = new Simulation({ ...config!, dynamics: { ...config!.dynamics!, model: 'sixDof', wind: 'shear' } }, { headless: true, equations: false });
    while (sim.guidance.phase !== 'gravityTurn' && sim.state.t < 60) sim.step(sim.suggestedDt());
    expect(sim.guidance.phase).toBe('gravityTurn');
    expect(sim.state.airspeed).toBeGreaterThan(first - 2);
    expect(sim.state.airspeed).toBeLessThan(first + 5);
  }, 120_000);

  it('tunes a designed ascent\'s pitch-over on a free turn, but for its own: the stored turn belongs to the pitch-over it came from', () => {
    const { config } = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 100));
    const { best, results } = autotune(config!, [config!.guidance.kickAngle + 0.3, 12], [1]);
    expect(best!.guidance.design).toBeDefined();
    expect(best!.guidance.design!.turnPitch).toBeUndefined();
    // held to the stored turn, the wide one flew as well as the other
    expect(results.map((r) => r.success)).toEqual([true, false]);
    // the design as it stands is one of the candidates, and keeps its turn
    const { kickAngle, maxTurnRate, design } = config!.guidance;
    expect(autotune(config!, [kickAngle], [maxTurnRate]).best!.guidance.design).toEqual(design);
  }, 120_000);

  it('gives Electron\'s own guidance the throttle of its designed ascent with 150 kg and more', () => {
    const own = vehicleById('electron').boostThrottle;
    expect(own).toEqual(practice.boostThrottleFor('electron', 150, false));
    expect(own).toEqual(practice.boostThrottleFor('electron', 300, false));
    expect(ALL_VEHICLES.filter((v) => v.boostThrottle).map((v) => v.id)).toEqual(['electron']);
  });

  it('puts a small kick stage in reach of high and long orbits: the second stage goes lower first, or into the whole ellipse', () => {
    // with no reserve left for the kick stage's burns neither had an ascent
    // 152 kg to 1500 km: with 4 % left the mission ended on its target from 300 km, and 79 km low once it flew the stored turn
    const circle = designAscent(mission('electron', 'mahia', { perigee: 1500e3, apogee: 1500e3, inclination: 45 }, 152, { satelliteId: 'cubesats' }));
    expect(circle.best).toMatchObject({ onTarget: true, reason: 'ok', direct: false, reserve: 1 });
    expect(circle.config!.guidance.design!.turnPitch!.length).toBeGreaterThan(20);
    expect(flyToTarget(circle.config!, circle.config!.guidance).onOrbit).toBe(true);
    // 170 kg to 1350 km: an insertion higher up was flown and its mission never was, for four flights already known to miss were looked at in its place
    const { best, config } = designAscent(mission('electron', 'mahia', { perigee: 1350e3, apogee: 1350e3, inclination: 45 }, 170, { satelliteId: 'cubesats' }));
    expect(best).toMatchObject({ onTarget: true, reserve: 1, lowAltitude: LOW_INSERTION.electron.higher![0].altitude });
    expect(config!.guidance.design!.coreLeft).toBeGreaterThanOrEqual(0.02);
    expect(flyToTarget(config!, config!.guidance).onOrbit).toBe(true);
    const ellipse = designAscent(mission('electron', 'mahia', { perigee: 250e3, apogee: 12000e3, inclination: 45 }, 40));
    expect(ellipse.config).toBeDefined();
    expect(ellipse.config!.guidance.design!.cutoffAnomalyDeg).toBeDefined();
    expect(ellipse.best).toMatchObject({ onTarget: true });
  }, 300_000);

  it('goes on to a smaller remainder where the insertion higher up arrives with too little to spare, and to the next height where one is out of reach', () => {
    // 112 kg to 1900 km: from 285 km the mission arrived with less than 100 m/s to spare, the search fell back on 190 km, which misses, and took that for the one that had arrived
    // 180 kg to 1400 km: 300 km is not enough and 400 km on its path out of reach, and the launch ended 160 km low; on the path to 190 km the nose swung by 17 deg on the way to 400
    for (const [payload, height, inclination] of [[112, 1900e3, 80], [180, 1400e3, 42]] as const) {
      const { config, best } = designAscent(mission('electron', 'mahia', { perigee: height, apogee: height, inclination }, payload, { satelliteId: 'cubesats' }));
      expect(best).toMatchObject({ onTarget: true, reserve: 1, direct: false });
      expect(best!.lowAltitude).toBeGreaterThan(LOW_INSERTION.electron.altitudes[0]);
      expect(flyToTarget(config!, config!.guidance).onOrbit).toBe(true);
      const nose: { watch?: NoseWatch } = {};
      toInsertion(config!, (flown) => (nose.watch ??= new NoseWatch(flown)).sample());
      for (const swing of nose.watch!.swings()) expect(swing.deg).toBeLessThan(7);
    }
  }, 300_000);

  it('climbs as its flights do where the kick stage cannot pay for the orbit whatever the pitch-over', () => {
    // 170 kg to 1600 km: every ascent misses, and the search's last pitch-over swung the nose by 12 deg on the way
    const { config, best } = designAscent(mission('electron', 'mahia', { perigee: 1600e3, apogee: 1600e3, inclination: 50 }, 170, { satelliteId: 'cubesats' }));
    expect(best).toMatchObject({ onTarget: false, published: true, reserve: 1, lowAltitude: LOW_INSERTION.electron.altitudes[0] });
    const nose: { watch?: NoseWatch } = {};
    toInsertion(config!, (flown) => (nose.watch ??= new NoseWatch(flown)).sample());
    for (const swing of nose.watch!.swings()) expect(swing.deg).toBeLessThan(7);
  }, 300_000);

  it('stores the turn of the vehicles in the table, and of no other', () => {
    expect([...practice.STORED_TURN].sort()).toEqual(['electron', 'falcon9']);
    const { config } = designAscent(mission('vegac', 'kourou', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 1500));
    expect(config!.guidance.design).toBeDefined();
    expect(config!.guidance.design!.turnPitch).toBeUndefined();
  }, 120_000);

  it('flies a first stage\'s throttle by its points of time, and its nose above the airflow once the air is thin', () => {
    const base = mission('falcon9', 'cape', { perigee: 500e3, apogee: 500e3, inclination: 51.6 }, 8000), own = guidanceForVehicle(vehicleById('falcon9'));
    const flown = (more: Partial<AscentDesign>): { share: (t: number) => number; angle: (t: number) => number; cutoff: () => number } => {
      const cfg: MissionConfig = { ...base, guidance: { ...own, ...designedPitchOver(own, 4), design: { handoverQ: 500, ...more } },
        dynamics: { model: 'pointMass', wind: 'calm', seed: 0, explicitGuidance: { law: 'peg', cycleS: 4 } } };
      const run = (t: number) => {
        const sim = new Simulation(cfg, { headless: true, equations: false });
        while (sim.state.t < t) sim.step(sim.suggestedDt());
        return sim.state;
      };
      const cutoff = (): number => {
        const sim = new Simulation(cfg, { headless: true, equations: false }), meco = () => sim.events.find((e) => e.key === 'evt.meco');
        while (!meco() && sim.state.t < 300) sim.step(sim.suggestedDt());
        return meco()!.t;
      };
      return { cutoff, share: (t) => run(t).throttle, angle: (t) => {
        const s = run(t), air = sub(s.v, cross(v3(0, 0, OMEGA_EARTH), s.r));
        return s.pitchCmd - Math.asin(dot(air, s.r) / norm(air) / norm(s.r)) * 180 / Math.PI;
      } };
    };
    const plain = flown({ boostThrottle: [[46, 1], [50, 0.78], [55, 0.78], [61, 0.94]] });
    expect(plain.share(30)).toBeCloseTo(1, 3);
    expect(plain.share(52)).toBeCloseTo(0.78, 3);
    expect(plain.share(80)).toBeCloseTo(0.94, 3);
    const up = flown({ boostThrottle: [[0, 1]], noseUp: { deg: 5, belowQ: 12e3 } }), level = flown({ boostThrottle: [[0, 1]] });
    expect(up.angle(115) - level.angle(115)).toBeGreaterThan(3);
    expect(Math.abs(up.angle(70) - level.angle(70))).toBeLessThan(0.1);
    // back on the airflow when the first stage cuts off, and until the next engine steers
    const late = flown({ handoverQ: 1, boostThrottle: [[0, 1]], noseUp: { deg: 5, belowQ: 12e3 } }), off = late.cutoff();
    expect(late.angle(off - 12)).toBeGreaterThan(3);
    for (const t of [off - 0.2, off + 2]) expect(Math.abs(late.angle(t)), `T+${t} s`).toBeLessThan(0.6);
  }, 60_000);

  it('holds the last stage at the design\'s throttle all the way up, and no stage before it', () => {
    const base = mission('falcon9', 'cape', { perigee: 500e3, apogee: 500e3, inclination: 51.6 }, 4000);
    const own = guidanceForVehicle(vehicleById('falcon9'));
    const thrusts = (throttle: number): { first: number; last: number } => {
      const sim = new Simulation({ ...base, guidance: { ...own, ...designedPitchOver(own, 2), parkingAltitude: 500e3, design: { handoverQ: 500, direct: true, throttle } },
        dynamics: { model: 'pointMass', wind: 'calm', seed: 0, explicitGuidance: { law: 'peg', cycleS: 4 } } }, { headless: true, equations: false });
      const at = (t: number): number => { while (sim.state.t < t) sim.step(sim.suggestedDt()); return sim.state.thrust; };
      return { first: at(100), last: at(250) };
    };
    const full = thrusts(1), held = thrusts(0.8);
    // the plan looks ahead at the last stage, so the paths differ by the last digits
    expect(held.first / full.first).toBeCloseTo(1, 6);
    expect(held.last / full.last).toBeCloseTo(0.8, 3);
  }, 60_000);

  // H-IIA passes its placard on every way here. A low flight that ends at 137 × 644 km is gentler still, and sets nothing.
  it.each([[300e3, 11000], [250e3, 11300]])('measures the load by the gentlest flight of each way that meets its insertion, whatever the order: %d m, %d kg', (height, payload) => {
    const out = designAscent(mission('h2a202', 'tanegashima', { perigee: height, apogee: height, inclination: 30.4 }, payload));
    expect(out.best, `${height}`).toMatchObject({ reason: 'ok', onTarget: true });
    for (const direct of [true, false]) {
      const orbited = out.candidates.filter((c) => c.direct === direct && (c.reason === 'ok' || c.reason === 'maxQ'));
      const kept = orbited.filter((c) => c.reason === 'ok').map((c) => c.maxQ), over = orbited.filter((c) => c.reason === 'maxQ').map((c) => c.maxQ);
      if (direct) expect([kept.length > 1, over.length > 1]).toEqual([true, true]);
      if (kept.length && over.length) expect(Math.max(...kept)).toBeLessThan(Math.min(...over));
      // none kept is past the measure of a gentler one that met its insertion: 2 % at most
      const met = orbited.filter((c) => c.cycleS === undefined && (direct || Math.abs(c.perigee - 200e3) < 60e3 && c.apogee < height + 60e3)).map((c) => c.maxQ);
      if (kept.length) expect(Math.max(...kept)).toBeLessThanOrEqual(Math.max(vehicleById('h2a202').maxQ, Math.min(...met)) * 1.02);
    }
  }, 600_000); // up to 236 s on a slow CI runner

  it('times a kick stage\'s first burn by the kick stage, and spends it on the perigee', () => {
    const flown = (perigee: number, apogee: number, inclination: number, payload: number) => {
      const { config, best } = designAscent(mission('electron', 'mahia', { perigee, apogee, inclination }, payload, { satelliteId: 'cubesats' }));
      const sim = new Simulation(config!, { headless: true, equations: false });
      while (!sim.done && sim.state.t < 5 * 3600) sim.step(sim.suggestedDt());
      const all = (key: string) => sim.events.filter((e) => e.key === key);
      return { best, all, left: sim.vehicle.stages[2].propellant };
    };
    // the second stage, spent but still on when the burn is planned, has 5 % of its load left: six minutes were timed as 5 s, begun at the apoapsis, and the orbit took two burns more and two and a quarter hours
    const circle = flown(1000e3, 1000e3, 45, 150), ellipse = flown(500e3, 2000e3, 42, 160);
    for (const flight of [circle, ellipse]) {
      const [planned] = flight.all('evt.burnScheduled'), [start] = flight.all('evt.burnStart'), [end] = flight.all('evt.burnComplete');
      expect(Math.abs(Number(planned.params!.dur) - (end.t - start.t))).toBeLessThan(5);
      expect(flight.all('evt.burnStart')).toHaveLength(1);
      expect(flight.all('evt.targetOrbit')).toHaveLength(1);
    }
    expect(Number(circle.all('evt.burnScheduled')[0].params!.dur)).toBeGreaterThan(300);
    // on an ellipse the burn cancelled the radial speed as well and went on for a level path: a raise of 152 s took 372 s and left 5.8 of the 20 kg, or ran dry
    expect(ellipse.left).toBeGreaterThan(12);
    expect(ellipse.best).toMatchObject({ onTarget: true, lowAltitude: LOW_INSERTION.electron.altitudes[0] });
  }, 120_000);

  it('raises an ellipse\'s perigee without spending the kick stage on the last tenth of a degree, and leaves a satellite\'s own weak engine its passes', () => {
    const own = (cfg: MissionConfig) => {
      const sim = new Simulation(cfg, { headless: true, equations: false });
      while (!sim.done && sim.state.t < 24 * 3600) sim.step(sim.suggestedDt());
      return sim;
    };
    // 0.1 deg to turn, inside the band, near the highest latitude, where that is a turn of several degrees about the radius: the stage ran dry on it
    const kick = own(mission('electron', 'mahia', { perigee: 700e3, apogee: 1200e3, inclination: 39.21 }, 150, { satelliteId: 'cubesats' }));
    expect(kick.events.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
    expect(kick.vehicle.stages[2].propellant).toBeGreaterThan(9);
    // 22 N: steered along the path the raise had no radial speed left to pause on, and one burn went on for three hours, past the perigee
    const passes = own(mission('soyuz21a', 'baikonur', { perigee: 345e3, apogee: 811e3, inclination: 64.8 }, 2700, { satelliteId: 'earthObs' })).events;
    expect(passes.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
    const starts = passes.filter((e) => e.key === 'evt.burnStart'), ends = passes.filter((e) => e.key === 'evt.burnPaused' || e.key === 'evt.burnComplete');
    expect(starts.length).toBeGreaterThan(5);
    starts.forEach((e, k) => expect(ends[k].t - e.t).toBeLessThan(900));
  }, 60_000);

  it('does not wait a revolution low in the air for an apoapsis that has only just gone by', () => {
    // the second stage ends 9 and 15 m/s short, 18 s past the apoapsis with the perigee at 151 and 130 km: the kick stage waited a revolution, and no ascent was found where 293 and 296 kg had one
    for (const payload of [294, 295]) {
      const { config, best } = designAscent(mission('electron', 'mahia', { perigee: 180e3, apogee: 500e3, inclination: 39.3 }, payload, { satelliteId: 'cubesats' }));
      expect(best).toMatchObject({ onTarget: true, reason: 'ok', published: true });
      const sim = new Simulation(config!, { headless: true, equations: false });
      while (!sim.done && sim.state.t < 5 * 3600) sim.step(sim.suggestedDt());
      expect(sim.events.find((e) => e.key === 'evt.burnScheduled')!.params).toMatchObject({ kind: 'circularize', tgo: 1 });
      expect(sim.events.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
    }
    // only the burn that ends an insertion: plane changes made one after another past the apoapsis ran a Fregat dry on its way to 150 x 190 km
    const turned = new Simulation(mission('soyuz21b', 'plesetsk', { perigee: 150e3, apogee: 190e3, inclination: 49 }, 1600, { satelliteId: 'cubesats' }), { headless: true, equations: false });
    while (!turned.done && turned.state.t < 12 * 3600) turned.step(turned.suggestedDt());
    expect(turned.events.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
    expect(turned.vehicle.deltaVRemaining()).toBeGreaterThan(900);
  }, 120_000);

  it('does not take a flight that ran dry in its last burn for one that ends on its target, wherever in the band it stopped', () => {
    // 230 kg is a kilogram past what goes to 500 km: the last trim, of 7 m/s, takes the last 0.4 kg and leaves 499 x 508 km
    const { best, config } = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 230, { satelliteId: 'cubesats' }));
    expect(best).toMatchObject({ reason: 'ok', onTarget: false });
    const sim = new Simulation(config!, { headless: true, equations: false });
    while (!sim.done && sim.state.t < 5 * 3600) sim.step(sim.suggestedDt());
    const off = sim.events.find((e) => e.key === 'evt.offTargetOrbit')!.params!;
    for (const height of [off.peJudgedM, off.apJudgedM]) expect(Math.abs(Number(height) - 500e3)).toBeLessThan(10e3);
    expect(sim.events.some((e) => e.key === 'evt.insufficientDv')).toBe(true);
    expect(flyToTarget(config!, config!.guidance).onOrbit).toBe(false);
  }, 300_000);

  it('takes Electron straight to its height where the kick stage has a plane to turn to', () => {
    // as its flights 36 and 37 went, to 550 km at 32.7 deg from 39 deg south; 1.3 deg are turned from the low insertion, as on flights 94 to 101
    const to = (inclination: number, payload: number) => designAscent(mission('electron', 'mahia', { perigee: 550e3, apogee: 550e3, inclination }, payload, { satelliteId: 'cubesats' }));
    const { config, best } = to(32.7, 11), { path } = LOW_INSERTION.electron.straightWhereTurned!;
    expect(best).toMatchObject({ direct: true, onTarget: true });
    // both passed 71 km at T+140 s; on the light flights' 60 the nose fell and rose again, by 3.9 deg here and 7.1 in six-DOF
    let at = 0, nose: NoseWatch | undefined;
    toInsertion(config!, (flown) => {
      (nose ??= new NoseWatch(flown)).sample();
      if (flown.state.t < BOOST_PATH.electron.t) at = flown.state.altitude;
    });
    expect(Math.abs(at - path)).toBeLessThan(800);
    expect(nose!.swings()).toHaveLength(1);
    expect(nose!.swings()[0].deg).toBeLessThan(2);
    expect(to(38, 100).best).toMatchObject({ direct: false, onTarget: true, lowAltitude: LOW_INSERTION.electron.altitudes[0] });
  }, 120_000);

  it('burns more of Electron\'s first stage for a payload that does not reach its orbit with the published remainder', () => {
    const at = (payload: number) => designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, payload));
    // 100 kg is what its flights carry; Rocket Lab's guide (8.0, p. 35) rates it at about 198 kg to this orbit
    const light = at(100), rated = at(198), { share, less } = CORE_LEFT.electron;
    expect(light.best).toMatchObject({ published: true, reserve: 1 });
    for (const out of [light, rated]) {
      expect(out.best).toMatchObject({ direct: false, onTarget: true });
      expect(Math.max(...out.candidates.map((c) => c.kickAngle))).toBeLessThanOrEqual(GUIDANCE_FIELDS.kickAngleDeg.range[1]);
    }
    expect(light.config!.guidance.design!.coreLeft).toBe(share);
    // at the guide's limit the first stage burns all of its load, and the second still ends the climb by itself
    expect(rated.config!.guidance.design!.coreLeft).toBe(less!.at(-1));
    expect(rated.best!.reserve).toBe(1);
    expect(rated.best!.spare).toBeGreaterThan(100);
  }, 600_000);

  it('takes a heavier Electron up on a higher path, as its flights go, so that no engine has to lift the nose again after the first stage', () => {
    const { t, altitude, byPayload } = BOOST_PATH.electron, [low] = LOW_INSERTION.electron.altitudes, heavy = throttleAt(byPayload!, 150);
    expect(heavy).toBeGreaterThan(altitude);
    // with 150 kg on the light flights' 60 km, and the second stage's burn ending 10 km higher, the nose fell and rose again by 10.6 deg
    // a circle of 300 km and an ellipse from there go that way too: straight in, the climb to 300 km lifted the nose by 8 to 11 deg
    for (const [payload, perigee, apogee, height] of [[80, 500e3, 500e3, altitude], [125, 500e3, 500e3, (altitude + heavy) / 2], [150, 500e3, 500e3, heavy],
      [150, 300e3, 300e3, heavy], [100, 300e3, 600e3, altitude]] as const) {
      const { config } = designAscent(mission('electron', 'mahia', { perigee, apogee, inclination: apogee > perigee ? 45 : 97.4 }, payload));
      expect(config!.guidance.parkingAltitude).toBe(low);
      let at = 0, nose: NoseWatch | undefined;
      const sim = toInsertion(config!, (flown) => {
        (nose ??= new NoseWatch(flown)).sample();
        if (flown.state.t < t) at = flown.state.altitude;
      });
      expect(Math.abs(at - height)).toBeLessThan(600);
      expect(Math.abs(norm(sim.state.r) - R_EARTH - low)).toBeLessThan(3e3);
      expect(nose!.swings()).toHaveLength(1);
      for (const swing of nose!.swings()) expect(swing.deg).toBeLessThan(6.5);
    }
  }, 120_000);

  it('ends the second burn of Electron higher up on the way to the orbits whose flights do, and nowhere else', () => {
    const [low] = LOW_INSERTION.electron.altitudes, [far, east] = LOW_INSERTION.electron.higher!;
    const at = (payload: number, height: number, inclination: number) => {
      const { config, best } = designAscent(mission('electron', 'mahia', { perigee: height, apogee: height, inclination }, payload));
      expect(best).toMatchObject({ direct: false, onTarget: true, reserve: 1 });
      const nose: { watch?: NoseWatch } = {};
      toInsertion(config!, (flown) => (nose.watch ??= new NoseWatch(flown)).sample());
      expect(nose.watch!.swings()).toHaveLength(1);
      expect(nose.watch!.swings()[0].deg).toBeLessThan(7);
      return { ends: config!.guidance.parkingAltitude, throttle: config!.guidance.design!.boostThrottle, left: config!.guidance.design!.coreLeft };
    };
    // F31 (118 kg to 750 km) and F18 (50 kg to 1 200 km) on the programme of a heavy payload; ten flights with 90 to 100 kg to 550 to 575 km at 40.5 to 42 deg
    expect(at(118, 750e3, 98.34)).toEqual({ ends: far.altitude, throttle: boostThrottleFor('electron', 150, false), left: CORE_LEFT.electron.share });
    expect(at(100, 575e3, 42)).toMatchObject({ ends: east.altitude, throttle: boostThrottleFor('electron', 100, false) });
    // F22 and F83 went lower at that inclination, F51 and F84 at the next ones, and F53 just under 700 km
    for (const [height, inclination] of [[470e3, 42], [543e3, 42.96], [643e3, 98.02]] as const) expect(at(100, height, inclination).ends).toBe(low);
    // near its limit a payload keeps what the climb to there would take
    expect(at(240, 700e3, 40).ends).toBe(low);
  }, 240_000);

  it('aims a low ellipse over the poles short of its apogee, by what the field adds to it', () => {
    const target = { perigee: 200e3, apogee: 500e3, inclination: 97.4 };
    const { config, best } = designAscent(mission('electron', 'mahia', target, 150));
    expect(best).toMatchObject({ direct: true, onTarget: true, published: true });
    // on the ellipse of the cut-off's instant the highest point of the orbit came out 17 km too high
    expect(config!.guidance.design!.apogeeAim! - target.apogee).toBeLessThan(-12e3);
    expect(config!.guidance.design!.apogeeAim! - target.apogee).toBeGreaterThan(-22e3);
    expect(config!.guidance.design!.coreLeft).toBe(CORE_LEFT.electron.share);
    let nose: NoseWatch | undefined;
    toInsertion(config!, (flown) => (nose ??= new NoseWatch(flown)).sample());
    for (const swing of nose!.swings()) expect(swing.deg).toBeLessThan(7);
    // near the equator's side of 45 deg the ellipse needs no such aim
    expect(designAscent(mission('electron', 'mahia', { ...target, inclination: 45 }, 150)).config!.guidance.design!.apogeeAim).toBeUndefined();
  }, 120_000);

  it('gives a six-DOF Electron the remainder its point mass reaches the target with', () => {
    const cfg = mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 100, { dynamics: { model: 'sixDof', wind: 'calm', seed: 1 } });
    const { best, config } = designAscent(cfg);
    expect(best!.reason).toBe('ok');
    expect(config!.guidance.design!.coreLeft).toBe(CORE_LEFT.electron.share);
  }, 600_000);

  it('finds a flight straight to a sun-synchronous orbit that the flight then repeats', () => {
    const cfg = mission('h2a202', 'tanegashima', sso, 3500);
    const steps: number[] = [];
    const out = designAscent(cfg, (n) => steps.push(n));
    expect(out.best).toMatchObject({ direct: true, reason: 'ok', published: true, onTarget: true });
    expect(steps).toEqual(out.candidates.map((_, i) => i + 1));
    expect(Math.abs(out.best!.perigee - 798e3)).toBeLessThanOrEqual(60e3);
    expect(Math.abs(out.best!.apogee - 798e3)).toBeLessThanOrEqual(60e3);
    // the vehicle's published path and one burn, for a vehicle outside the two-burn table: nothing else is flown once it ends on the target
    expect(out.candidates.every((c) => c.direct && c.published)).toBe(true);
    let handover: { t: number; q: number } | undefined, load = 0;
    const flown = toInsertion(out.config!, ({ state }) => {
      if (!handover && state.ascentPhase === 'closedLoop') handover = { t: state.t, q: state.q };
      // rule A: until then the nose turns to the plan no further than the load allows (`alphaBudget`)
      if (!handover && state.q < 12e3 && state.altitude > 25e3) load = Math.max(load, state.q * offAirflow(state));
    });
    expect(flown.cfg.guidance.design).toEqual({ handoverQ: 500, direct: true, azimuthDeg: 110 });
    expect(handover!.t).toBeGreaterThan(60);
    expect(handover!.q).toBeGreaterThan(400);
    expect(handover!.q).toBeLessThan(510);
    expect(load).toBeGreaterThan(500);
    expect(load).toBeLessThan(2150);
    expect(flown.state.elements.periapsisAlt).toBeCloseTo(out.best!.perigee, 6);
    // and so does the mission that keeps only the design's figures beside the vehicle's own guidance, as the app stores it
    expect({ ...guidanceForVehicle(vehicleById('h2a202')), ...designSettings(out.config!).guidance }).toEqual(out.config!.guidance);
    // the caller's own mission is not touched
    expect(cfg.guidance.design).toBeUndefined();
  }, 120_000);

  it('ends in the plane asked for when launched at the time its late turn asks for', () => {
    const orbit = orbitById('sso'), site = siteById('tanegashima'), from = new Date('2026-09-22T18:00:00Z');
    const at = (nodeShiftDeg?: number) => launchWindows(orbit, site, from, 1, undefined, nodeShiftDeg)[0].time;
    const out = designAscent({ ...mission('h2a202', 'tanegashima', orbit, 1500), launchTime: at() });
    expect(out.best).toMatchObject({ direct: true, published: true, onTarget: true });
    const shift = out.config!.guidance.design!.nodeShiftDeg!;
    expect(shift).toBeGreaterThan(1.5);
    expect(shift).toBeLessThan(5);
    const flown = flyToTarget({ ...out.config!, launchTime: at(shift) }, out.config!.guidance);
    expect(flown).toMatchObject({ onTarget: true, onOrbit: true });
    expect(Math.abs(flown.nodeShiftDeg)).toBeLessThan(0.5);
    // at the time of the direct heading the orbit is right and the plane is not
    expect(flyToTarget({ ...out.config!, launchTime: at() }, out.config!.guidance)).toMatchObject({ onTarget: false });
  }, 240_000); // up to 62 s on CI

  it('leaves the atmosphere on the vehicle\'s published path, whatever the payload', () => {
    const height = (cfg: MissionConfig, t: number): number => {
      const sim = new Simulation(cfg, { headless: true, equations: false });
      while (sim.state.t < t && !sim.done) sim.step(Math.min(sim.suggestedDt(), Math.max(1e-6, t - sim.state.t)));
      return sim.state.altitude;
    };
    const { t, altitude } = BOOST_PATH.h2a202;
    const [light, heavy] = [1500, 3500].map((payload) => designAscent(mission('h2a202', 'tanegashima', sso, payload)));
    for (const out of [light, heavy]) expect(Math.abs(height(out.config!, t) - altitude)).toBeLessThan(400);
    expect(light.best!.kickAngle).not.toBe(heavy.best!.kickAngle);
  }, 120_000);

  it('takes PSLV into a high ellipse in one burn that ends past the perigee, on its lower path', () => {
    // PSLV-C39: 1 425 kg to 284 × 20 650 km; PS4 cut off at 455 km
    const out = designAscent(mission('pslvxl', 'sriharikota', { perigee: 284e3, apogee: 20650e3, inclination: 19.2 }, 1425));
    expect(out.best).toMatchObject({ direct: true, published: true, reason: 'ok' });
    expect(out.best!.cutoffAnomalyDeg).toBeGreaterThan(0);
    expect(Math.abs(out.best!.apogee / 20650e3 - 1)).toBeLessThan(0.02);
    expect(Math.abs(out.best!.perigee - 284e3)).toBeLessThan(60e3);
    const flown = toInsertion(out.config!);
    expect(flown.state.altitude).toBeGreaterThan(out.best!.perigee);
    expect(dot(flown.state.r, flown.state.v)).toBeGreaterThan(0);
    // the shortest coast that reaches it: none after it is tried
    expect(Math.max(...out.candidates.map((c) => c.coastS!))).toBe(out.best!.coastS);
  }, 120_000);

  it('ends Vega-C\'s third stage at the highest of its published heights a payload reaches', () => {
    const at = (payload: number, altitude: number) => designAscent(mission('vegac', 'kourou', { perigee: altitude, apogee: altitude, inclination: 98 }, payload));
    const light = at(1240, 666e3), heavy = at(1900, 576e3);
    expect(light.best).toMatchObject({ direct: false, published: true, onTarget: true, lowAltitude: 276e3 });
    expect(heavy.best).toMatchObject({ direct: false, published: true, onTarget: true, lowAltitude: 231e3 });
    expect(light.config!.guidance.parkingAltitude).toBe(276e3);
  }, 120_000);

  it('gives a six-DOF flight the pitch-over that takes it along the path the point mass found', () => {
    const orbit = { ...sso, perigee: 625e3, apogee: 625e3, inclination: 86.66 };
    const cfg = mission('falcon9', 'vandenberg', orbit, 9600, { boosterRecovery: true, recoveryPlan: { core: { kind: 'droneShip' } }, dynamics: { model: 'sixDof', wind: 'calm', seed: 1 } });
    const { best, config, candidates } = designAscent(cfg);
    const found = candidates.find((c) => c.onTarget)!;
    expect(best!.reason).toBe('ok');
    expect(best!.direct).toBe(found.direct);
    // the rigid vehicle lags its command, so the same figure would take it higher
    expect(best!.kickAngle).toBeGreaterThan(found.kickAngle * 1.05);
    const heightAt = (flown: MissionConfig, t: number): number => {
      const sim = new Simulation(flown, { headless: true, equations: false });
      while (sim.state.t < t && !sim.done) sim.step(sim.suggestedDt());
      return sim.state.altitude;
    };
    // another pitch-over flies its own turn, not the one stored with the design
    const { turnPitch: _, ...design } = config!.guidance.design!, other = { ...config!.guidance, kickAngle: found.kickAngle, design };
    const point: MissionConfig = { ...config!, guidance: other, dynamics: { ...config!.dynamics!, model: 'pointMass' } };
    const same: MissionConfig = { ...config!, guidance: other };
    // the end of the first stage's burn
    const path = heightAt(point, 144);
    expect(Math.abs(heightAt(config!, 144) / path - 1)).toBeLessThan(0.05);
    expect(heightAt(same, 144) / path - 1).toBeGreaterThan(0.08);
  }, 600_000); // up to 212 s on CI
});
