import { describe, expect, it } from 'vitest';
import type { MissionConfig } from '../src/types';
import { GUIDANCE_FIELDS } from '../src/config/validation';
import { BOOST_PATH, boostThrottleFor, CORE_LEFT, LOW_INSERTION, TURNS_IN } from '../src/data/insertion-practice';
import { ALL_VEHICLES, vehicleById } from '../src/data/vehicles';
import { designAscent } from '../src/physics/ascent-design';
import { flyToTarget } from '../src/physics/autotune';
import { OMEGA_EARTH, R_EARTH } from '../src/physics/constants';
import { DEFAULT_FAILURE, guidanceForVehicle } from '../src/physics/defaults';
import { Simulation } from '../src/physics/simulation';
import { cross, dot, norm, normalize, sub, v3 } from '../src/physics/vec3';
import { NoseWatch } from './nose-swing';
import { mission, toInsertion } from './designed-mission';

/** One flight of a Monte Carlo set, in six-DOF as the app flies it: drawn wind, air, thrust and masses. */
const drawn = (config: MissionConfig, run: number): MissionConfig => ({ ...config, dynamics: { ...config.dynamics!, model: 'sixDof', wind: 'calm', seed: 20260919, dispersion: { seed: 1, run } } });

// Beside tests/ascent-design.test.ts and not in it: together they took one of the three unit shards past CI's time limit on a slow runner.
describe('S20-LV: Electron\'s designed ascent', () => {
  it('leaves in Electron\'s first stage what lets the second reach the orbit by itself with 100 m/s to spare, and stores the turn where the first remainders do not', () => {
    // with 4.5 % left the second stage carries 150 kg there with 276 m/s to spare, and 180 with too little: 2 % leaves it 181
    const heavy = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 180));
    expect(heavy.best).toMatchObject({ onTarget: true, reserve: 1 });
    expect(heavy.best!.spare).toBeGreaterThan(100);
    expect(heavy.config!.guidance.design!.coreLeft).toBeLessThan(CORE_LEFT.electron.share);
    // with 7 % left the second stage ran dry on the way up, the insertion ended at 579 km for 700, and the turn was not stored
    const high = designAscent(mission('electron', 'mahia', { perigee: 700e3, apogee: 700e3, inclination: 98.2 }, 150));
    expect(high.best).toMatchObject({ onTarget: true, reason: 'ok' });
    expect(high.config!.guidance.design!.turnPitch!.length).toBeGreaterThan(20);
  }, 120_000);

  it('gives Electron\'s own guidance the throttle of its designed ascent with least to spare', () => {
    const own = vehicleById('electron').boostThrottle;
    expect(own).toEqual(boostThrottleFor('electron', { kg: 300 }));
    expect(own).toEqual(boostThrottleFor('electron', { kg: 150, spare: 751, inclination: 97.4 }));
    expect(ALL_VEHICLES.filter((v) => v.boostThrottle).map((v) => v.id)).toEqual(['electron']);
  });

  it('puts a small kick stage in reach of high and long orbits: the second stage goes lower first, or into the whole ellipse', () => {
    // with no reserve left for the kick stage's burns neither had an ascent
    // 152 kg to 1500 km: with 4 % left the mission ended on its target from 300 km, and 79 km low once it flew the stored turn
    const circle = designAscent(mission('electron', 'mahia', { perigee: 1500e3, apogee: 1500e3, inclination: 45 }, 152, { satelliteId: 'cubesats' }));
    expect(circle.best).toMatchObject({ onTarget: true, reason: 'ok', direct: false, reserve: 1 });
    expect(circle.config!.guidance.design!.turnPitch!.length).toBeGreaterThan(20);
    expect(flyToTarget(circle.config!, circle.config!.guidance).onOrbit).toBe(true);
    // 165 kg to 1350 km: an insertion higher up was flown and its mission never was, for four flights already known to miss were looked at in its place
    const { best, config } = designAscent(mission('electron', 'mahia', { perigee: 1350e3, apogee: 1350e3, inclination: 45 }, 165, { satelliteId: 'cubesats' }));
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
    // 180 kg to 1400 km: neither 300 nor 350 km is enough, and the launch ended 160 km low where 400 km was out of reach, on a path that passed 75 km at T+140 s for 70.5; on the path to 190 km the nose swung by 17 deg on the way to 400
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
    const own = (cfg: MissionConfig, hours = 24) => {
      const sim = new Simulation(cfg, { headless: true, equations: false });
      while (!sim.done && sim.state.t < hours * 3600) sim.step(sim.suggestedDt());
      return sim;
    };
    // 0.1 deg to turn, inside the band, near the highest latitude, where that is a turn of several degrees about the radius: the stage ran dry on it
    const kick = own(mission('electron', 'mahia', { perigee: 700e3, apogee: 1200e3, inclination: 39.21 }, 150, { satelliteId: 'cubesats' }));
    expect(kick.events.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
    expect(kick.vehicle.stages[2].propellant).toBeGreaterThan(9);
    // 22 N: steered along the path the raise had no radial speed left to pause on, and one burn went on for three hours, past the perigee.
    // It is on its orbit after 28 h: since #378 a pass ends where the speed to gain grows again, so they are more and shorter (22 h before), and the last, aimed in the field, may take a fifth of a revolution
    const passes = own(mission('soyuz21a', 'baikonur', { perigee: 345e3, apogee: 811e3, inclination: 64.8 }, 2700, { satelliteId: 'earthObs' }), 36).events;
    expect(passes.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
    const starts = passes.filter((e) => e.key === 'evt.burnStart'), ends = passes.filter((e) => e.key === 'evt.burnPaused' || e.key === 'evt.burnComplete');
    expect(starts.length).toBeGreaterThan(5);
    starts.forEach((e, k) => expect(ends[k].t - e.t).toBeLessThan(1200));
  }, 60_000);

  it('does not wait a revolution low in the air for an apoapsis that has only just gone by', () => {
    // the second stage ends 9 and 15 m/s short, 32 and 18 s past the apoapsis with the perigee at 151 and 130 km: the kick stage waited a revolution, and no ascent was found where 293 and 296 kg had one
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
    // nor one of many minutes: a stage of 100 N on an H-IIA of one's own, 6 m/s short of 190 km, burnt for 81 minutes while it sank, and was lost
    const spec = structuredClone(vehicleById('h2a202')), last = spec.stages[spec.stages.length - 1];
    spec.id = 'custom-weak';
    spec.stages.push({ id: 'weak', name: 'Weak', dryMass: 330, propellantMass: 1500, engine: { name: 'W', count: 1, thrustSL: 60, thrustVac: 100, ispSL: 200, ispVac: 315 },
      diameter: last.diameter, length: 1.5, restartable: true, sepDelay: 3, ignitionDelay: 3, color: '#222' });
    const weak = new Simulation({ ...mission('h2a202', 'tanegashima', { perigee: 190e3, apogee: 190e3, inclination: 30.5 }, 8738, { satelliteId: 'cubesats' }),
      vehicleId: spec.id, vehicleSpec: spec, guidance: guidanceForVehicle(spec, undefined, 'pointMass', 8738) }, { headless: true, equations: false });
    while (!weak.done && weak.state.t < 4 * 3600) weak.step(weak.suggestedDt());
    expect(Number(weak.events.find((e) => e.key === 'evt.burnScheduled')!.params!.tgo)).toBeGreaterThan(4000);
    expect(weak.events.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
  }, 120_000);

  it('judges a flight that ran dry in its last burn as the launch does: on its target inside the band, off it outside', () => {
    // 223 kg is the most that goes to 500 km: the last trim, of 7 m/s, takes the last 0.6 kg and leaves 498 x 503 km, inside the band
    const { best, config } = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 97.4 }, 223, { satelliteId: 'cubesats' }));
    expect(best).toMatchObject({ reason: 'ok', onTarget: true, lastResort: true });
    for (const [payload, on] of [[223, true], [224, false]] as const) {
      const cfg = { ...config!, payloadMassOverride: payload }, sim = new Simulation(cfg, { headless: true, equations: false });
      while (!sim.done && sim.state.t < 5 * 3600) sim.step(sim.suggestedDt());
      expect(sim.vehicle.deltaVRemaining()).toBeLessThan(1);
      expect(sim.events.some((e) => e.key === (on ? 'evt.targetOrbit' : 'evt.offTargetOrbit'))).toBe(true);
      expect(sim.events.some((e) => e.key === 'evt.insufficientDv')).toBe(!on);
      expect(flyToTarget(cfg, cfg.guidance).onOrbit).toBe(on);
      // and no otherwise at an hour that leaves the node somewhere else
      const elsewhere = flyToTarget({ ...cfg, orbit: { ...cfg.orbit, raanMode: 'fixed', raan: 100 } }, cfg.guidance);
      expect(elsewhere).toMatchObject({ onTarget: false, onOrbit: on });
    }
  }, 300_000);

  it('takes an ascent that leaves its kick stage empty only where no other arrives', () => {
    // 198 kg to 1166 km from Wallops: a kick stage that ran dry just inside the band, from 190 km, missed in half of sixty flights in other wind and thrust; from 285 km it keeps 9 m/s, and all of twelve arrive
    const wallops = designAscent(mission('electron', 'wallops', { perigee: 1166e3, apogee: 1166e3, inclination: 49.8 }, 198, { satelliteId: 'cubesats' }));
    expect(wallops.best).toMatchObject({ onTarget: true, lowAltitude: LOW_INSERTION.electron.higher![0].altitude });
    expect(wallops.best!.lastResort).toBeUndefined();
    const sim = new Simulation(wallops.config!, { headless: true, equations: false });
    while (!sim.done && sim.state.t < 5 * 3600) sim.step(sim.suggestedDt());
    expect(sim.events.find((e) => e.key === 'evt.targetOrbit')!.params!.dv).toBeGreaterThan(5);
    // 209 kg is the most that goes to 1200 km at 40 deg (the guide's curve ends there, at 214), and only so: from 300 km, with nothing left in the first stage or the last
    const most = designAscent(mission('electron', 'mahia', { perigee: 1200e3, apogee: 1200e3, inclination: 40 }, 209, { satelliteId: 'cubesats' }));
    expect(most.best).toMatchObject({ onTarget: true, lastResort: true, lowAltitude: 300e3 });
    expect(flyToTarget(most.config!, most.config!.guidance)).toMatchObject({ onOrbit: true, dry: true });
  }, 300_000);

  it('lets the satellite go on along the path with a raise whose kick stage is lost', () => {
    // 214 kg to 373 x 546 km, the kick stage gone half way: on the whole velocity to be gained the satellite's engine ran dry at 364 x 528 km
    const cfg = mission('electron', 'mahia', { perigee: 373e3, apogee: 546e3, inclination: 51.9 }, 214, { failure: { ...DEFAULT_FAILURE, mode: 'prematureSep', time: 3305.1, stage: 2 } });
    const sim = new Simulation({ ...cfg, guidance: guidanceForVehicle(vehicleById('electron'), undefined, 'pointMass', 214) }, { headless: true, equations: false });
    while (!sim.done && sim.state.t < 12 * 3600) sim.step(sim.suggestedDt());
    expect(sim.events.some((e) => e.key === 'evt.prematureSep')).toBe(true);
    expect(sim.events.some((e) => e.key === 'evt.targetOrbit')).toBe(true);
    expect(sim.vehicle.active!.spec.isSpacecraft && sim.vehicle.active!.propellant).toBeGreaterThan(15);
  });

  it('takes Electron straight to its height where the kick stage has a plane to turn to', () => {
    // as its flights 36 and 37 went, to 550 km at 32.7 deg from 39 deg south; flights 94 to 101, whose planes lie a degree nearer the equator than the pad, went by the low insertion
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

  it('turns on the way up into a plane nearer the equator than the pad, by 3.6 deg at most, and leaves the kick stage the rest', () => {
    // flights 36 and 37 left their second stages at 35.5 deg and their satellites at 32.7; the pad is at 39.07 deg from the Earth's centre. The kick stage alone could turn no payload to speak of
    const turned = (inclination: number, payload: number, height: number) => {
      const { config, best } = designAscent(mission('electron', 'mahia', { perigee: height, apogee: height, inclination }, payload, { satelliteId: 'cubesats' }));
      expect(best).toMatchObject({ onTarget: true });
      return { design: config!.guidance.design!, reached: toInsertion(config!).state.elements.i * 180 / Math.PI };
    };
    const near = turned(36.1, 200, 500e3), far = turned(32.7, 11, 550e3);
    expect(near.design.planeDeg).toBe(36.1);
    expect(far.design.planeDeg).toBeCloseTo(39.07 - TURNS_IN.electron.upTo, 1);
    for (const { design, reached } of [near, far]) expect(Math.abs(reached - design.planeDeg!)).toBeLessThan(0.1);
    // by a heading north of east, the further the more
    expect(near.design.azimuthDeg).toBeLessThan(80);
    expect(far.design.azimuthDeg).toBeLessThan(near.design.azimuthDeg!);
    const level = turned(39.3, 200, 500e3);
    expect(level.design.planeDeg ?? level.design.azimuthDeg).toBeUndefined();
  }, 120_000);

  it('counts the part of a turn that it leaves to the kick stage against what the ascent has to spare', () => {
    // 34.5 deg is a degree past the 3.6 that the ascent turns, and takes 130 m/s of the kick stage's 250. Not counted, 180 kg went with 2 % left in the first stage, and four of twelve dispersed flights ran the kick stage dry just short of the plane;
    // counted, but with the 100 m/s to spare that do for an ascent without a turn, one of twelve still did
    const { config, best } = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 34.5 }, 180, { satelliteId: 'cubesats' }));
    expect(best).toMatchObject({ direct: false, onTarget: true });
    expect(config!.guidance.design!.coreLeft).toBeLessThan(0.02);
    expect(best!.spare).toBeGreaterThan(150);
  }, 120_000);

  it('takes what the turn costs from what the ascent has to spare, and flies the programme and the path of what is left', () => {
    // 240 kg have 457 m/s to spare on the way to 500 km without the 3 deg to 36.1, and 153 with them. On the path of the 457 the kick stage ran dry, and the wide pitch-over that the search took for it swung the nose by 11 deg
    const { config, best } = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 36.1 }, 240, { satelliteId: 'cubesats' }));
    expect(best).toMatchObject({ direct: false, onTarget: true, published: true });
    const sim = new Simulation(config!, { headless: true, equations: false }), nose = new NoseWatch(sim);
    while (sim.state.t < 260) { sim.step(sim.suggestedDt()); nose.sample(); }
    expect(nose.swings()[0].deg).toBeLessThan(2);
  }, 120_000);

  it('keeps to the heading of a turned ascent in wind, and leaves the kick stage no speed across the plane', () => {
    // 200 kg to 36.1 deg in 16 m/s of wind, six-DOF: the turn had the heading of a first stage that leans 2.7 deg left to the wind, which took this one to -49 deg for 67,
    // and the second stage, a little short, left 90 m/s across the plane for the kick stage's eight minutes. One of seven such flights arrived; the twelve flown since all do
    const { config } = designAscent(mission('electron', 'mahia', { perigee: 500e3, apogee: 500e3, inclination: 36.1 }, 200, { satelliteId: 'cubesats' })), { azimuthDeg, planeDeg } = config!.guidance.design!;
    const heading = ({ r, v }: Simulation['state']): number => {
      const over = sub(v, cross(v3(0, 0, OMEGA_EARTH), r)), east = normalize(v3(-r.y, r.x, 0)), north = cross(normalize(r), east);
      return Math.atan2(dot(over, east), dot(over, north)) * 180 / Math.PI;
    };
    let kept = NaN;
    const flown = toInsertion(drawn(config!, 2), ({ state }) => { if (state.t < 140) kept = heading(state); });
    expect(Math.abs(kept - azimuthDeg!)).toBeLessThan(3);
    expect(flown.events.some((e) => e.key === 'evt.parkingOrbit')).toBe(true);
    expect(Math.abs(flown.state.elements.i * 180 / Math.PI - planeDeg!)).toBeLessThan(0.1);
  }, 300_000);

  it('does not let the air lift the nose of a light second stage before its engine lights', () => {
    // six-DOF: held 4 deg above the airflow through the cut-off, the nose rose by 8 deg in the 3.5 s that no engine steers, and by 12 in this wind; that of 300 kg to 180 x 500 km by 8 and 9
    const { config } = designAscent(mission('electron', 'mahia', { perigee: 550e3, apogee: 550e3, inclination: 45 }, 11, { satelliteId: 'cubesats' }));
    const sim = new Simulation(drawn(config!, 0), { headless: true, equations: false }), nose = new NoseWatch(sim);
    while (sim.state.t < 260) { sim.step(sim.suggestedDt()); nose.sample(); }
    expect(nose.swings()).toHaveLength(1);
    expect(nose.swings()[0].deg).toBeLessThan(6);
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

  it('takes Electron up on the path of its flights with as much to spare, so that no engine has to lift the nose again after the first stage', () => {
    const { t } = BOOST_PATH.electron, [low] = LOW_INSERTION.electron.altitudes;
    // what the ascent has to spare: 1 460 m/s with 80 kg, 990 with 125 and 750 with 150 to the near-polar 500 km, 810 to 300 km, and 1 600 with 100 kg at 45 deg
    // with 150 kg on a light flight's 58 km, and the second stage's burn ending 10 km higher, the nose fell and rose again by 10.6 deg
    // a circle of 300 km and an ellipse from there go that way too: straight in, the climb to 300 km lifted the nose by 8 to 11 deg
    for (const [payload, perigee, apogee, height] of [[80, 500e3, 500e3, 58.3e3], [125, 500e3, 500e3, 62e3], [150, 500e3, 500e3, 62e3], [150, 300e3, 300e3, 62e3], [100, 300e3, 600e3, 55.5e3]] as const) {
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
    // F31 (118 kg to 750 km) and F18 (50 kg to 1 200 km) on the programme that holds the thrust longest; ten flights with 90 to 100 kg to 550 to 575 km at 40.5 to 42 deg
    expect(at(118, 750e3, 98.34)).toEqual({ ends: far.altitude, throttle: boostThrottleFor('electron', { kg: 118, spare: 0, inclination: 98.34 }), left: CORE_LEFT.electron.share });
    expect(at(100, 575e3, 42)).toMatchObject({ ends: east.altitude, throttle: boostThrottleFor('electron', { kg: 100, spare: 1626, inclination: 42 }) });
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
});
