import { describe, expect, it } from 'vitest';
import type { MissionConfig, OrbitSpec } from '../src/types';
import { missionDocument, missionFileText, parseMissionDocument, type MissionState } from '../src/config/mission-file';
import { GUIDANCE_FIELDS, vehicleGuidanceFigureValid } from '../src/config/validation';
import { ONE_BURN_FIRST, ONE_BURN_RESERVE, TWO_BURN_INSERTION } from '../src/data/insertion-practice';
import { LAUNCH_AZIMUTHS, publishedAzimuth } from '../src/data/launch-azimuths';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { ALL_VEHICLES, designedVehicle, vehicleById } from '../src/data/vehicles';
import { designAscent, designedPitchOver, nearInsertion, owedTo } from '../src/physics/ascent-design';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { OMEGA_EARTH } from '../src/physics/constants';
import { planMission } from '../src/physics/mission';
import { Simulation } from '../src/physics/simulation';
import { cross, dot, norm, sub, v3 } from '../src/physics/vec3';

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
  });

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
    expect(valid({ handoverQ: 500, direct: true, parking: true, throttle: 0.85, coastS: 60, azimuthDeg: 140 })).toBe(true);
    for (const bad of [undefined, null, [], 'x', {}, { handoverQ: 0 }, { handoverQ: NaN }, { handoverQ: 500, direct: 1 }, { handoverQ: 500, parking: 1 }, { handoverQ: 500, throttle: 1.1 }, { handoverQ: 500, throttle: 0 }, { handoverQ: 500, coastS: -1 },
      { handoverQ: 500, coastS: 601 }, { handoverQ: 500, azimuthDeg: 361 }, { handoverQ: 500, extra: 1 }]) expect(valid(bad), JSON.stringify(bad)).toBe(false);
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

  it('lights the last stage after the coast and touches no other', () => {
    const v = vehicleById('pslvxl'), c = designedVehicle(v, { handoverQ: 500, coastS: 60 });
    expect(designedVehicle(v, undefined)).toBe(v);
    expect(c.stages[3].ignitionDelay).toBe(60);
    expect(c.stages.slice(0, 3)).toEqual(v.stages.slice(0, 3));
    expect(v.stages[3].ignitionDelay).not.toBe(60);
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
    // PSLV's last stage climbs past the target's height before its perigee is there
    const cfg = mission('pslvxl', 'sriharikota', { perigee: 520e3, apogee: 520e3, inclination: 97.5 }, 1700, { dynamics: peg });
    const fly = (direct?: boolean) => toInsertion({ ...cfg, guidance: { ...cfg.guidance, kickAngle: 14, kickDuration: 14, maxTurnRate: 1, parkingAltitude: 520e3,
      design: { handoverQ: 500, coastS: 3, azimuthDeg: 140, ...(direct ? { direct } : {}) } } }).state;
    const straight = fly(true), ordinary = fly();
    expect(Math.abs((straight.elements.periapsisAlt + straight.elements.apoapsisAlt) / 2 - 520e3)).toBeLessThan(2e3);
    expect(straight.elements.periapsisAlt).toBeGreaterThan(490e3);
    // the ordinary rules burn on for another five minutes, past the energy it needs
    expect(ordinary.t - straight.t).toBeGreaterThan(200);
    // with the energy but the perigee in the air it is not cut off: a Falcon 9 on a flat climb
    const flat = mission('falcon9', 'cape', { perigee: 500e3, apogee: 500e3, inclination: 51.6 }, 5000, { dynamics: peg });
    const low = toInsertion({ ...flat, guidance: { ...flat.guidance, kickAngle: 2.5, maxTurnRate: 1, parkingAltitude: 500e3, design: { handoverQ: 500, direct: true } } });
    expect(low.state.elements.periapsisAlt).toBeGreaterThan(100e3);
  }, 60_000);

  it('reads the published azimuth by the target\'s inclination, and turns no faster than 1 deg/s', () => {
    // a transfer at 28.5 deg: the site cannot launch under 30.4 deg, and the azimuth published for such a transfer is 96
    const out = designAscent(mission('h2a202', 'tanegashima', { perigee: 250e3, apogee: 35786e3, inclination: 28.5 }, 4000));
    const own = guidanceForVehicle(vehicleById('h2a202'));
    expect(out.config!.guidance.design).toEqual({ handoverQ: 500, direct: true, parking: true, azimuthDeg: 96 });
    expect(out.best!.onTarget).toBeUndefined();
    // it parks low and near circular first, as H-IIA does, where the vehicle's own guidance aims part of the way up
    const plan = (guidance: MissionConfig['guidance']) => planMission({ ...out.config!, guidance }, siteById('tanegashima'), vehicleById('h2a202'));
    expect(plan(out.config!.guidance).insertionApoapsis).toBe(plan(out.config!.guidance).insertionAltitude);
    expect(plan(own).insertionApoapsis).toBeGreaterThan(1500e3);
    expect(plan(out.config!.guidance).burns.length).toBeGreaterThan(0);
    expect(out.best!.apogee - out.best!.perigee).toBeLessThan(60e3);
    // a transfer is not flown to its end, and the low way is not tried after it
    expect(out.candidates.every((c) => c.direct)).toBe(true);
    expect(out.config!.guidance).toMatchObject(designedPitchOver(own, out.best!.kickAngle));
    expect(designedPitchOver(own, 24)).toEqual({ kickAngle: 24, kickDuration: 24, maxTurnRate: 1 });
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
    const light = designAscent(mission('falcon9', 'cape', circle, 4000));
    expect(light.best).toMatchObject({ direct: true, onTarget: true });
    expect(light.best!.reserve).toBeGreaterThan(ONE_BURN_RESERVE);
    expect(light.config!.guidance.design!.throttle).toBe(light.best!.throttle);
    // every throttle was tried, and the one kept left the most
    expect(new Set(light.candidates.map((c) => c.throttle))).toEqual(new Set([1, 0.92, 0.85, 0.78, 0.7]));
    expect(light.best!.mass).toBe(Math.max(...light.candidates.filter((c) => c.reason === 'ok').map((c) => c.mass)));
    const heavy = designAscent(mission('falcon9', 'cape', circle, 17000));
    expect(heavy.best).toMatchObject({ direct: false, onTarget: true });
    expect(heavy.best!.throttle).toBeUndefined();
    expect(heavy.candidates.every((c) => !c.direct || c.reason !== 'ok' || c.reserve < ONE_BURN_RESERVE)).toBe(true);
    expect(heavy.best!.perigee).toBeLessThan(260e3);
    expect(Math.abs(heavy.best!.apogee - 500e3)).toBeLessThan(20e3);
  }, 120_000);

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
    expect(held.first).toBe(full.first);
    expect(held.last / full.last).toBeCloseTo(0.8, 3);
  }, 60_000);

  it('measures the load by the gentlest flight of each way that meets its insertion, whatever the order', () => {
    // H-IIA passes its placard on every way here. A low flight that ends at 137 × 644 km is gentler still, and sets nothing.
    for (const [height, payload] of [[300e3, 9700], [250e3, 10000]]) {
      const out = designAscent(mission('h2a202', 'tanegashima', { perigee: height, apogee: height, inclination: 30.4 }, payload));
      expect(out.best, `${height}`).toMatchObject({ reason: 'ok', onTarget: true });
      for (const direct of [true, false]) {
        const orbited = out.candidates.filter((c) => c.direct === direct && (c.reason === 'ok' || c.reason === 'maxQ'));
        const kept = orbited.filter((c) => c.reason === 'ok').map((c) => c.maxQ), over = orbited.filter((c) => c.reason === 'maxQ').map((c) => c.maxQ);
        if (kept.length && over.length) expect(Math.max(...kept)).toBeLessThan(Math.min(...over));
        // none kept is past the measure of a gentler one that met its insertion: 2 % at most
        const met = orbited.filter((c) => c.cycleS === undefined && (direct || Math.abs(c.perigee - 200e3) < 60e3 && c.apogee < height + 60e3)).map((c) => c.maxQ);
        if (kept.length) expect(Math.max(...kept)).toBeLessThanOrEqual(Math.max(vehicleById('h2a202').maxQ, Math.min(...met)) * 1.02);
      }
    }
  }, 240_000);

  it('flies Electron\'s rated payload, which takes a wide pitch-over', () => {
    // Rocket Lab's guide (8.0, p. 35) gives about 198 kg to 500 km sun-synchronous
    const out = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 198));
    expect(out.best).toMatchObject({ direct: false, onTarget: true });
    expect(out.best!.kickAngle).toBeGreaterThan(24);
    // and no wider than the setup takes
    expect(Math.max(...out.candidates.map((c) => c.kickAngle))).toBeLessThanOrEqual(GUIDANCE_FIELDS.kickAngleDeg.range[1]);
  }, 240_000);

  it('finds a flight straight to a sun-synchronous orbit that the flight then repeats', () => {
    const cfg = mission('h2a202', 'tanegashima', sso, 3500);
    const steps: number[] = [];
    const out = designAscent(cfg, (n) => steps.push(n));
    expect(out.best).toMatchObject({ direct: true, reason: 'ok' });
    expect(steps).toEqual(out.candidates.map((_, i) => i + 1));
    // the most mass left among those it may keep
    const kept = out.candidates.filter((c) => c.reason === 'ok');
    expect(out.best!.mass).toBe(Math.max(...kept.map((c) => c.mass)));
    for (const c of kept) {
      expect(Math.abs(c.perigee - 798e3)).toBeLessThanOrEqual(60e3);
      expect(Math.abs(c.apogee - 798e3)).toBeLessThanOrEqual(60e3);
    }
    // Even the gentlest way there passes H-IIA's 40 kPa placard, an estimate: the flights that keep near its load stay, no others.
    const orbited = out.candidates.filter((c) => c.reason === 'ok' || c.reason === 'maxQ');
    const gentlest = Math.min(...orbited.map((c) => c.maxQ));
    expect(gentlest).toBeGreaterThan(vehicleById('h2a202').maxQ * 1.02);
    for (const c of orbited) expect(c.reason === 'ok').toBe(c.maxQ <= gentlest * 1.02);
    expect(orbited.some((c) => c.reason === 'maxQ')).toBe(true);
    expect(out.best!.onTarget).toBe(true);
    // one burn for the vehicles outside the table, and no other way once it ends on the target
    expect(out.candidates.every((c) => c.direct)).toBe(true);
    let handover: { t: number; q: number } | undefined, turned = 0;
    const flown = toInsertion(out.config!, ({ state }) => {
      if (!handover && state.ascentPhase === 'closedLoop') handover = { t: state.t, q: state.q };
      // rule A: until then the nose stays on the airflow, in the thin air under 4 kPa too
      if (!handover && state.q < 4000 && state.altitude > 25e3) turned = Math.max(turned, offAirflow(state));
    });
    expect(flown.cfg.guidance.design).toEqual({ handoverQ: 500, direct: true, azimuthDeg: 110 });
    expect(handover!.t).toBeGreaterThan(60);
    expect(handover!.q).toBeGreaterThan(400);
    expect(handover!.q).toBeLessThan(510);
    expect(turned).toBeLessThan(0.02);
    expect(flown.state.elements.periapsisAlt).toBeCloseTo(out.best!.perigee, 6);
    // the caller's own mission is not touched
    expect(cfg.guidance.design).toBeUndefined();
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
    const point: MissionConfig = { ...config!, guidance: { ...config!.guidance, kickAngle: found.kickAngle }, dynamics: { ...config!.dynamics!, model: 'pointMass' } };
    const same: MissionConfig = { ...config!, guidance: { ...config!.guidance, kickAngle: found.kickAngle } };
    // the end of the first stage's burn
    const path = heightAt(point, 144);
    expect(Math.abs(heightAt(config!, 144) / path - 1)).toBeLessThan(0.05);
    expect(heightAt(same, 144) / path - 1).toBeGreaterThan(0.08);
  }, 300_000);
});
