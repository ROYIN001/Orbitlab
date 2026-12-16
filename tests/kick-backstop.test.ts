/**
 * `kick hand-over: the six-DOF kick ends, at the latest, where the gravity turn hands over` (the owner's choice of
 * 2026-12-16, "ก. จบที่อากาศเบาบาง"). `AscentGuidance.update`, the `'kick'` phase, in the six-DOF's form only
 * (`requireDownrangeKick` true): the kick ends as it does today when its end test is met (`t − kickStart ≥
 * kickDuration` and the downrange angle of the ground velocity ≥ `kickAngle`), and also, whatever that test says, at
 * the first update at which the gravity turn's own hand-over to the closed loop is due:
 *
 *   no fixed hand-over (`closedLoopStart` undefined): (q < 4000 && height > 25e3 && t > 30) || height >= gravityTurnEnd,
 *     height = inp.height ?? inp.altitude (the `'gravityTurn'` phase's own test, character for character);
 *   a fixed hand-over (`closedLoopStart` defined): t >= closedLoopStart.
 *
 * At that update the command's phase is `'closedLoop'`. Unchanged: the kick's command, the end test, the point mass's
 * form (no such exit), every flight whose kick ends on its end test first. Why: a dispersed six-DOF flight whose
 * ground velocity never turns `kickAngle` downrange stayed in `'kick'` until its propellant was gone (trial 11 of the
 * Falcon 9 navigation Monte Carlo set), and a 0° kick in calm air on an eastward azimuth can never end (the ground
 * velocity drifts back-range: the angle is negative).
 *
 *   KB1  The hand-over ends a kick whose end test is not met (six-DOF form): the guidance alone, the set-up of
 *        tests/rigid-wind-guidance.test.ts (the equator at +X, up +X, east +Y, azimuth 90°, `pitchOverAltitude` 50,
 *        `kickAngle` 4, `kickDuration` 12, `gravityTurnEnd` 65 km), the kick entered at t = 0, the ground and air
 *        velocity (100, −8, 0) m/s, 4.6° back-range, so that the end test is never met; a fresh guidance per row.
 *        Still `'kick'` in thick air (q 30,000 Pa, height 10 km) at t = 12, 40, 100 s; `'closedLoop'` at q 3,999,
 *        height 25,001 m, t 31 s; each part of that test at its edge still `'kick'`; `'closedLoop'` at height =
 *        `gravityTurnEnd` (q 30,000, t 20), `'kick'` 1 m below; the two `'closedLoop'` rows again with `altitude`
 *        carrying the height; `height` 10 km with `altitude` 30 km (q 3,999, t 31) still `'kick'`, and `height` 60 km
 *        with `altitude` 65 km (q 30,000, t 20) still `'kick'`. The exit does not wait for the kick's duration ("whatever
 *        that test says" includes its duration part): `'closedLoop'` at `gravityTurnEnd` (q 30,000) at t 6; a kick
 *        entered at an update where the hand-over is already due (a fresh guidance's first update, above the pitch-over
 *        height, at the thin-air row) begins and ends there, `'closedLoop'`, and in the point mass's form (the air
 *        velocity along the vertical) that update is `'kick'`.
 *   KB2  A fixed hand-over (`closedLoopStart` 140 s): the thin-air row still `'kick'`; t 139.99 `'kick'`; t 140
 *        `'closedLoop'`. Inside the kick's duration (`closedLoopStart` 5 s, thick air): t 4.99 `'kick'`; t 5
 *        `'closedLoop'`.
 *   KB3  The 0° kick: with a back-range part (100, −0.5, 0) still `'kick'` at t 12 and 100 in thick air and
 *        `'closedLoop'` at the thin-air row; with none (100, 0, 0) or a downrange part (100, 0.5, 0) `'gravityTurn'`
 *        at t 12, as today.
 *   KB4  What must not move: (i) the end test met first, (100, 8, 0) at t 12 in thick air: `'gravityTurn'`, and
 *        `'kick'` at t 11.99; (ii) the point mass's form (`requireDownrangeKick` absent, the air velocity along the
 *        vertical): still `'kick'` at the thin-air row and at `gravityTurnEnd`; (iii) KB1's stuck kick in thick air,
 *        one guidance driven through t = 0, 6, 12 and 100 s, the commands at 6 (the kick half made), 12 and 100 s:
 *        `dir`, `pitchDeg` and `throttle` as the base `1b24507` returns them, bit for bit; and, where the q·α placard
 *        does not bind (q 5,000 Pa, height 10 km: the budget 2,100 / 5,000 rad, 24°), the same stuck kick at t = 3, 6
 *        and 12 s, recorded from the base the same way, the three `dir` different from one another (the kick's
 *        progress shows).
 *   KB5  The two flights (six-DOF, flown step by step as `flyRun` of src/physics/monte-carlo.ts builds the
 *        simulation), each guidance update's inputs and phase recorded: (a) trial 11 of the navigation set
 *        (tests/heavy/monte-carlo-matrix.ts's mission, `drawDispersion(spec, DEFAULT_DISPERSIONS, 1, 11)`, PEG,
 *        crosswind, tactical navigation); (b) the reference mission with `kickAngle` 0, calm, standard law. Each: still
 *        `'kick'` at the first update at or after T+60 s; the first update after the kick began that is not `'kick'`
 *        is `'closedLoop'`, between T+90 and T+120 s, with the hand-over due and the downrange angle below the kick
 *        angle (the end test did not end it); every earlier update of the kick has the hand-over not due. (a) also
 *        holds `evt.guidanceEngaged` by T+150 s. A flight still in its kick at T+200 s is stopped and fails.
 *
 * Where the bounds come from: every expected phase is the rule's own definition above, at the edges its inequalities
 * name. KB5's windows (T+60 s, T+90 to T+120 s, T+150 s) bracket the orchestrating session's figures with the rule on a
 * scratch tree: trial 11's kick ends T+105.21 s at 34.17 km, the angle there −1.17°, `evt.guidanceEngaged` T+135.2 s;
 * the 0° kick ends T+102.99 s at 34.02 km. On the base both kicks never end (trial 11 `evt.outOfPropellant` T+561.3 s,
 * the 0° kick T+558.4 s). KB4 (iii)'s numbers are recorded from the base by running it; nothing else is.
 */
import { describe, expect, it } from 'vitest';
import { DEG, R_EARTH } from '../src/physics/constants';
import { DEFAULT_GUIDANCE } from '../src/physics/defaults';
import { AscentGuidance, type AscentPhase, type GuidanceInputs } from '../src/physics/guidance';
import { add, cross, dot, normalize, scale, v3, type Vec3 } from '../src/physics/vec3';
import { enuFrame } from '../src/physics/orbital';
import { Simulation } from '../src/physics/simulation';
import { vehicleById } from '../src/data/vehicles';
import { DEFAULT_DISPERSIONS, drawDispersion, type FlightDispersion } from '../src/physics/dispersion';
import { runMission } from '../src/physics/monte-carlo';
import type { GuidanceParams, MissionConfig } from '../src/types';
import { fleetCaseConfig, referenceCase } from './heavy/flex-matrix';

// ---------------------------------------------------------------------------------------------------------------
// KB1 to KB4: the guidance alone
// ---------------------------------------------------------------------------------------------------------------

// Equator at +X: local up = +X, east = +Y, north = +Z. The kick is east (azimuth 90°).
const input = (changes: Partial<GuidanceInputs> = {}): GuidanceInputs => ({
  t: 0, r: v3(R_EARTH + 1000, 0, 0), v: v3(100, 0, 0), vAir: v3(100, 0, 0),
  altitude: 1000, altitudeAGL: 1000, q: 0, thrustAccelFull: 15, thrustAccel: 15,
  timeToGo: () => 300, stageBurnTimeLeft: 250, stageDvLeft: 4000, nextStageAccel: 10,
  kickStageAccel: 10, apoapsisAlt: 1500, isFirstStage: true, maxAccel: 40,
  maxQPlacard: 50000, requireDownrangeKick: true, ...changes,
});
const PARAMS: GuidanceParams = { ...DEFAULT_GUIDANCE, pitchProgram: undefined, pitchOverAltitude: 50, kickAngle: 4, kickDuration: 12 };
const guidance = (changes: Partial<GuidanceParams> = {}) => new AscentGuidance({ ...PARAMS, ...changes }, 90 * DEG, 0, 200000);
const GT_END = PARAMS.gravityTurnEnd;

/** 4.6° back-range: the end test is never met. */
const BACK = v3(100, -8, 0);
const vel = (v: Vec3, pointMass = false): Partial<GuidanceInputs> => pointMass
  ? { v, vAir: v, requireDownrangeKick: undefined }
  : { v, vAir: v, vGround: v };
/** q, height (and `altitude` with it), t */
const at = (q: number, h: number, t: number): Partial<GuidanceInputs> => ({ q, height: h, altitude: h, t });
const THICK = (t: number) => at(30000, 10e3, t);
const THIN = at(3999, 25001, 31);

/** A fresh guidance, the kick entered at t = 0, then one update: its phase. */
function phaseAt(row: Partial<GuidanceInputs>, velocity: Partial<GuidanceInputs> = vel(BACK), params: Partial<GuidanceParams> = {}): AscentPhase {
  const g = guidance(params);
  const entry = g.update(input({ ...velocity }));
  expect(entry.phase, 'the kick is entered at t = 0').toBe('kick');
  return g.update(input({ ...velocity, ...row })).phase;
}

describe('kick hand-over, KB1: the hand-over ends a six-DOF kick whose end test is not met', () => {
  it.each([12, 40, 100])('still a kick in thick air at t = %d s', (t) => {
    expect.soft(phaseAt(THICK(t))).toBe('kick');
  });
  it('the closed loop at q 3,999 Pa, height 25,001 m, t 31 s', () => {
    expect.soft(phaseAt(THIN)).toBe('closedLoop');
  });
  it.each([
    ['q 4,000 Pa', at(4000, 25001, 31)],
    ['height 25,000 m', at(3999, 25000, 31)],
    ['t 30 s', at(3999, 25001, 30)],
  ] as const)('each part of the thin-air test at its edge: %s is still a kick', (_, row) => {
    expect.soft(phaseAt(row)).toBe('kick');
  });
  it('the closed loop at height = gravityTurnEnd (q 30,000, t 20); a kick 1 m below', () => {
    expect(GT_END).toBe(65e3);
    expect.soft(phaseAt(at(30000, GT_END, 20))).toBe('closedLoop');
    expect.soft(phaseAt(at(30000, GT_END - 1, 20))).toBe('kick');
  });
  it('the height read is inp.height ?? inp.altitude', () => {
    expect.soft(phaseAt({ q: 3999, height: undefined, altitude: 25001, t: 31 }), 'thin air, altitude only').toBe('closedLoop');
    expect.soft(phaseAt({ q: 30000, height: undefined, altitude: GT_END, t: 20 }), 'gravityTurnEnd, altitude only').toBe('closedLoop');
    expect.soft(phaseAt({ q: 3999, height: 10e3, altitude: 30e3, t: 31 }), 'height 10 km, altitude 30 km').toBe('kick');
    expect.soft(phaseAt({ q: 30000, height: 60e3, altitude: GT_END, t: 20 }), 'height 60 km, altitude 65 km').toBe('kick');
  });
  it('the exit does not wait for the kick\'s duration: the closed loop at gravityTurnEnd (q 30,000) at t 6', () => {
    expect.soft(phaseAt(at(30000, GT_END, 6))).toBe('closedLoop');
  });
  it('a kick entered where the hand-over is already due begins and ends in that update; the point mass\'s stays a kick', () => {
    expect.soft(guidance().update(input({ ...vel(BACK), ...THIN })).phase, 'six-DOF').toBe('closedLoop');
    expect.soft(guidance().update(input({ ...vel(v3(100, 0, 0), true), ...THIN })).phase, 'point mass').toBe('kick');
  });
});

describe('kick hand-over, KB2: a fixed hand-over (closedLoopStart 140 s)', () => {
  it('the thin-air row is still a kick; t 139.99 a kick; t 140 the closed loop', () => {
    const fixed = { closedLoopStart: 140 };
    expect.soft(phaseAt(THIN, vel(BACK), fixed), 'thin air').toBe('kick');
    expect.soft(phaseAt(THICK(139.99), vel(BACK), fixed), 't 139.99').toBe('kick');
    expect.soft(phaseAt(THICK(140), vel(BACK), fixed), 't 140').toBe('closedLoop');
  });
  it('inside the kick\'s duration (closedLoopStart 5 s): t 4.99 a kick; t 5 the closed loop', () => {
    const fixed = { closedLoopStart: 5 };
    expect.soft(phaseAt(THICK(4.99), vel(BACK), fixed), 't 4.99').toBe('kick');
    expect.soft(phaseAt(THICK(5), vel(BACK), fixed), 't 5').toBe('closedLoop');
  });
});

describe('kick hand-over, KB3: the 0° kick', () => {
  const zero = { kickAngle: 0 };
  const back = vel(v3(100, -0.5, 0));
  it('a back-range part: still a kick at t 12 and 100 s in thick air', () => {
    expect.soft(phaseAt(THICK(12), back, zero), 't 12').toBe('kick');
    expect.soft(phaseAt(THICK(100), back, zero), 't 100').toBe('kick');
  });
  it('a back-range part: the closed loop at the thin-air row', () => {
    expect.soft(phaseAt(THIN, back, zero)).toBe('closedLoop');
  });
  it('no back-range part, or a downrange part: the gravity turn at t 12, as today', () => {
    expect.soft(phaseAt(THICK(12), vel(v3(100, 0, 0)), zero), 'none').toBe('gravityTurn');
    expect.soft(phaseAt(THICK(12), vel(v3(100, 0.5, 0)), zero), 'downrange').toBe('gravityTurn');
  });
});

/**
 * KB4 (iii): the stuck kick of KB1 in thick air at t = 6, 12 and 100 s, as `1b24507` returns it (recorded there by
 * running this case). The q·α placard (2,100 / 30,000 rad, 4.0°) holds all three 4.0° from the air velocity toward
 * the command, so `dir` is the same at the three instants but for its z part's last bits.
 */
const STUCK_RECORDED: { dir: [number, number, number]; pitchDeg: number; throttle: number }[] = [
  { dir: [0.9999516860794929, -0.009829827403344637, 1.3055537544353607e-18], pitchDeg: 89.43678330601512, throttle: 1 },
  { dir: [0.9999516860794929, -0.009829827403344637, 2.0038901049135084e-18], pitchDeg: 89.43678330601512, throttle: 1 },
  { dir: [0.9999516860794929, -0.009829827403344637, 2.0038901049135084e-18], pitchDeg: 89.43678330601512, throttle: 1 },
];

/**
 * KB4 (iii), where the placard does not bind: the same stuck kick at q 5,000 Pa, height 10 km (the budget 2,100 / 5,000
 * rad, 24°, wider than the kick and the back-range air velocity together), t = 3, 6 and 12 s, as `1b24507` returns it
 * (recorded there by running this case).
 */
const STUCK_FREE_RECORDED: { dir: [number, number, number]; pitchDeg: number; throttle: number }[] = [
  { dir: [0.9998476951563914, 0.017452406437283515, 1.0686516840418957e-18], pitchDeg: 89.0000000000001, throttle: 1 },
  { dir: [0.9993908270190959, 0.034899496702500976, 2.136977846428571e-18], pitchDeg: 88.00000000000006, throttle: 1 },
  { dir: [0.9975640502598243, 0.06975647374412532, 4.2713521145274716e-18], pitchDeg: 85.99999999999996, throttle: 1 },
];

describe('kick hand-over, KB4: what must not move', () => {
  it('(i) the end test met first: a kick at t 11.99, the gravity turn at t 12', () => {
    const g = guidance(), ahead = vel(v3(100, 8, 0));
    expect(g.update(input(ahead)).phase).toBe('kick');
    expect(g.update(input({ ...ahead, ...THICK(11.99) })).phase).toBe('kick');
    expect(g.update(input({ ...ahead, ...THICK(12) })).phase).toBe('gravityTurn');
  });
  it('(ii) the point mass\'s form gets no such exit: still a kick at the thin-air row and at gravityTurnEnd', () => {
    const up = vel(v3(100, 0, 0), true);
    expect.soft(phaseAt(THIN, up), 'thin air').toBe('kick');
    expect.soft(phaseAt(at(30000, GT_END, 20), up), 'gravityTurnEnd').toBe('kick');
  });
  it('(iii) the stuck kick\'s command in thick air is the base\'s, bit for bit', () => {
    const g = guidance();
    g.update(input(vel(BACK)));
    const got = [6, 12, 100].map((t) => g.update(input({ ...vel(BACK), ...THICK(t) })));
    got.forEach((c, j) => {
      expect(c.phase, `instant ${j}`).toBe('kick');
      expect.soft(c.dir.x, `instant ${j} dir.x`).toBe(STUCK_RECORDED[j].dir[0]);
      expect.soft(c.dir.y, `instant ${j} dir.y`).toBe(STUCK_RECORDED[j].dir[1]);
      expect.soft(c.dir.z, `instant ${j} dir.z`).toBe(STUCK_RECORDED[j].dir[2]);
      expect.soft(c.pitchDeg, `instant ${j} pitchDeg`).toBe(STUCK_RECORDED[j].pitchDeg);
      expect.soft(c.throttle, `instant ${j} throttle`).toBe(STUCK_RECORDED[j].throttle);
    });
  });
  it('(iii) the stuck kick\'s command where the placard does not bind (q 5,000 Pa) is the base\'s, bit for bit', () => {
    const g = guidance();
    g.update(input(vel(BACK)));
    const got = [3, 6, 12].map((t) => g.update(input({ ...vel(BACK), ...at(5000, 10e3, t) })));
    // the kick's progress shows: no two of the three commands alike
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) {
      expect([got[a].dir.x, got[a].dir.y, got[a].dir.z], `instants ${a} and ${b} differ`).not.toEqual([got[b].dir.x, got[b].dir.y, got[b].dir.z]);
    }
    got.forEach((c, j) => {
      expect(c.phase, `instant ${j}`).toBe('kick');
      expect.soft(c.dir.x, `instant ${j} dir.x`).toBe(STUCK_FREE_RECORDED[j].dir[0]);
      expect.soft(c.dir.y, `instant ${j} dir.y`).toBe(STUCK_FREE_RECORDED[j].dir[1]);
      expect.soft(c.dir.z, `instant ${j} dir.z`).toBe(STUCK_FREE_RECORDED[j].dir[2]);
      expect.soft(c.pitchDeg, `instant ${j} pitchDeg`).toBe(STUCK_FREE_RECORDED[j].pitchDeg);
      expect.soft(c.throttle, `instant ${j} throttle`).toBe(STUCK_FREE_RECORDED[j].throttle);
    });
  });
});

// ---------------------------------------------------------------------------------------------------------------
// KB5: the two flights
// ---------------------------------------------------------------------------------------------------------------

interface Update { t: number; phase: AscentPhase; due: boolean; angleDeg: number; height: number }

/** The hand-over test, written out: the gravity turn's own, with no fixed hand-over (checked below). */
const due = (inp: GuidanceInputs, gravityTurnEnd: number): boolean => {
  const h = inp.height ?? inp.altitude;
  return (inp.q < 4000 && h > 25e3 && inp.t > 30) || h >= gravityTurnEnd;
};

/** atan2(vGround·ĥ, vGround·n̂), n̂ = plumb, ĥ = normalize(ĉ × n̂), ĉ = normalize(r̂ × d̂), d̂ the plan's azimuth in enuFrame(r). */
function downrangeAngle(inp: GuidanceInputs, azimuth: number): number {
  const { east, north, up } = enuFrame(inp.r);
  const d = add(scale(north, Math.cos(azimuth)), scale(east, Math.sin(azimuth)));
  const n = inp.plumb!, c = normalize(cross(up, d)), h = normalize(cross(c, n));
  return Math.atan2(dot(inp.vGround!, h), dot(inp.vGround!, n));
}

const STOP_S = 200;

/**
 * Fly six-DOF as `flyRun` builds the simulation, recording every guidance update, to T+`until` s once the kick has
 * ended, or to T+200 s while it has not.
 */
function flyKick(cfg: MissionConfig, until: number, dispersion?: FlightDispersion) {
  const sim = new Simulation(cfg, { headless: true, equations: false, rigidOptions: { recordLoop: false }, ...(dispersion ? { dispersion } : {}) });
  const params = sim.cfg.guidance, az = sim.plan.azimuthRotating;
  const updates: Update[] = [];
  const update = sim.guidance.update.bind(sim.guidance);
  sim.guidance.update = (inp: GuidanceInputs) => {
    const cmd = update(inp);
    updates.push({ t: inp.t, phase: cmd.phase, due: due(inp, params.gravityTurnEnd), angleDeg: downrangeAngle(inp, az) / DEG, height: inp.height ?? inp.altitude });
    return cmd;
  };
  const kickOver = () => {
    const start = updates.findIndex((u) => u.phase === 'kick');
    return start >= 0 && updates.slice(start).some((u) => u.phase !== 'kick');
  };
  while (!sim.done && sim.state.t < STOP_S && !(kickOver() && sim.state.t >= until)) sim.step(sim.suggestedDt());
  return { sim, params, updates };
}

function judgeKick(name: string, flight: ReturnType<typeof flyKick>, window: [number, number]) {
  const { params, updates } = flight;
  const start = updates.findIndex((u) => u.phase === 'kick');
  expect(start, `${name}: the kick begins`).toBeGreaterThanOrEqual(0);
  const at60 = updates.find((u) => u.t >= 60);
  expect(at60?.phase, `${name}: the phase at the first update at or after T+60 s`).toBe('kick');
  const endAt = updates.findIndex((u, i) => i > start && u.phase !== 'kick');
  const last = updates[updates.length - 1];
  expect(endAt, `${name}: the kick has not ended by T+${last.t.toFixed(1)} s (${last.phase}, the angle ${last.angleDeg.toFixed(2)}°)`).toBeGreaterThan(start);
  const end = updates[endAt];
  const told = `${name}: the kick ends T+${end.t.toFixed(2)} s at ${(end.height / 1e3).toFixed(2)} km, the angle ${end.angleDeg.toFixed(2)}°`;
  expect(end.phase, told).toBe('closedLoop');
  expect(end.t, told).toBeGreaterThanOrEqual(window[0]);
  expect(end.t, told).toBeLessThanOrEqual(window[1]);
  expect(end.due, `${told}: the hand-over is due`).toBe(true);
  expect(end.angleDeg, `${told}: below the kick angle`).toBeLessThan(params.kickAngle);
  const early = updates.slice(start, endAt).filter((u) => u.due);
  expect(early.map((u) => u.t), `${name}: kick updates with the hand-over already due`).toEqual([]);
}

/** The Falcon 9 reference mission, as tests/heavy/monte-carlo-matrix.ts builds it. */
const reference = (): MissionConfig => fleetCaseConfig(referenceCase('falcon9')!);

describe('kick hand-over, KB5: the two flights', () => {
  it('(a) trial 11 of the navigation set leaves its kick on the hand-over, and PEG engages', { timeout: 60_000 }, () => {
    const base = reference();
    const cfg = runMission({ ...base, dynamics: { model: 'sixDof', wind: 'crosswind', seed: 20260919, explicitGuidance: { law: 'peg' }, navigation: { grade: 'tactical' } } }, 'peg');
    const flight = flyKick(cfg, 150, drawDispersion(vehicleById('falcon9'), DEFAULT_DISPERSIONS, 1, 11).dispersion);
    expect(flight.params.kickAngle, 'the six-DOF kick angle').toBe(3.5);
    expect(flight.params.gravityTurnEnd).toBe(65e3);
    expect(flight.params.closedLoopStart, 'no fixed hand-over').toBeUndefined();
    judgeKick('trial 11', flight, [90, 120]);
    expect(flight.sim.state.t, 'flown on to T+150 s').toBeGreaterThanOrEqual(150);
    expect(flight.sim.events.map((e) => e.key), 'by T+150 s').toContain('evt.guidanceEngaged');
  });

  it('(b) the 0° kick, calm, leaves its kick on the hand-over', { timeout: 60_000 }, () => {
    const base = reference();
    const cfg = runMission({ ...base, guidance: { ...base.guidance, kickAngle: 0 }, dynamics: { model: 'sixDof', wind: 'calm', seed: 20260919 } }, 'standard');
    const flight = flyKick(cfg, 0);
    expect(flight.params.kickAngle, 'the kick angle flown').toBe(0);
    expect(flight.params.gravityTurnEnd).toBe(65e3);
    expect(flight.params.closedLoopStart, 'no fixed hand-over').toBeUndefined();
    judgeKick('0° kick', flight, [90, 120]);
  });
});
