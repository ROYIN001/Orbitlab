/**
 * `relief ceiling: below Mach 0.3 the six-DOF load relief's limit is the trim torque's alone` (the owner's choice of
 * 2026-12-16, "เริ่มแพ็กเกจ Mach 0.3"; docs/development/reports/kick-recovery-cause.md §5). In the six-DOF, on the
 * ascent, while the air-relative Mach number is below 0.3, the load relief's limit is the trim torque's alone: the
 * confidence ceiling (`snapshot.aero.validAngleRad`, 15°) does not bind. From Mach 0.3 up, everything is as today.
 * Exactly:
 *
 *   `RIGID_CEILING_FREE_MACH = 0.3`, exported from src/physics/sim/constants.ts;
 *   `RigidRuntime.ascentAngleLimit(snapshot, dynamicPressure, mach = 0, ceiling = true)`:
 *     `ceiling` true: today's function, bit for bit;
 *     `ceiling` false: the argument check as today; `Math.PI` at q = 0; else, with today's `margin`,
 *       with a table: the first k = 1 … 90 whose static moment at k° exceeds `margin`, then 30 bisections between
 *         (k − 1)° and k°, the answer the lower end (an angle within the margin); no such k: `Math.PI`;
 *       without a table: today's `perSinAngle`; `Math.PI` when it is not positive or `margin >= perSinAngle`, else
 *         `Math.asin(margin / perSinAngle)`;
 *   the simulation's load relief: `runtime.ascentAngleLimit(snapshot, q, mach, ascentCeilingBinds(mach))`,
 *     `mach = vAirMag / atm.a`, `ascentCeilingBinds(mach)` being `mach >= RIGID_CEILING_FREE_MACH` (constants.ts).
 *
 * The static moment is not monotone in the angle (on Falcon 9 at Mach 0.2 it peaks near 77° and falls toward 90°):
 * the rule is the first crossing going up, not a bisection on [0°, 90°].
 *
 *   RC1  `ceiling` true is today's function: the standalone Falcon 9 snapshot of tests/rigid-aero-tables.test.ts at
 *        (q, Mach) = (1,000, 0.1), (4, 0.2), (5,000, 0.8), (22,000, 0.9), (35,000, 1.5), called with three arguments,
 *        the five values the base `f72179e` returns (recorded there by running this case), `toBe`; and the same five
 *        called with `true`, `toBe`.
 *   RC2  `ceiling` false is the trim torque's alone (the same snapshot, Mach 0.2; the margin read as the static moment
 *        at the limit the torque sets at 1,000 Pa): (i) q 0, `Math.PI`; (ii) q 1,000 (the torque binds below 15°),
 *        within 1e-9 rad of the `ceiling` true value; (iii) q 4 and 1: above 15° and below 90°, the moment at the
 *        answer within the margin (to 1e-6 of it), at the answer + 1e-4 rad above it, and at every 0.25° from 0° up to
 *        the answer within it (the first crossing); (iv) the trap: q = margin ÷ the mean of the moment per pascal at
 *        its peak and at 90° (at that q the moment at 90° is within the margin, the peak's is not, both asserted): not
 *        `Math.PI`, below the peak's angle, and (iii)'s checks; (v) q = margin ÷ (2 × the peak per pascal), where the
 *        torque holds every angle: `Math.PI`; (vi) no table: `perSinAngle` written out, one q on each side of
 *        `margin >= perSinAngle`; (vii) the narrow peak: q such that the margin is the mean of the moment at the
 *        peak (its angle on the 0.25° grid) and the larger of the moments 3° either side of it (at that q the moments
 *        at 70°, 80° and 90° are within the margin and the peak's is not, asserted): not `Math.PI`, between the peak
 *        − 3° and the peak, and (iii)'s checks (a search in steps coarser than 1° can step over it).
 *   RC3  The simulation lifts the ceiling below Mach 0.3 and only there: the Falcon 9 reference mission (the fleet's
 *        nominal flight) in the crosswind to T+40 s, `ascentAngleLimit` wrapped: every call's fourth argument is
 *        `mach >= RIGID_CEILING_FREE_MACH` for its third; both `false` and `true` calls occur; the first call above
 *        500 Pa; the constant is 0.3. And the edge itself, which no flight lands on: `ascentCeilingBinds` true at
 *        `RIGID_CEILING_FREE_MACH`, at 0.3001 and at `Infinity`; false at the constant − 1e-12, at 0.2999 and at 0.
 *   RC4  The two flights (as `flyRun` of src/physics/monte-carlo.ts builds the simulation, each guidance update's phase
 *        and the downrange angle of the ground velocity recorded as tests/kick-backstop.test.ts records them):
 *        (a) trial 11 of the navigation set (PEG, tactical navigation, crosswind), to T+30 s; (b) draw 21 of the same
 *        seed, no navigation, standard law, crosswind, to T+75 s. Each: at the first update at which the kick's
 *        duration has passed (t − the kick's first update ≥ `kickDuration`) the downrange angle is positive; the
 *        first phase after `'kick'` is `'gravityTurn'` (the end test), 8 s to 12 s after the kick began. (a) is then
 *        flown on to T+170 s: `evt.guidanceEngaged` logged (the dispersed PEG flight engages its guidance; the
 *        orchestrating session saw it at T+153.47 s with the rule), no event of severity `'fail'`, still `'ascent'`.
 *        (b) also: still `'ascent'` at T+75 s, no event of severity `'fail'`.
 *   RC5  What must not move: the reference mission in calm air, standard law, to the first step at or after T+60 s:
 *        `t`, `r`, `v`, `rigid.attitudeQ` and `mass` as the base `f72179e` flies them (recorded there by running this
 *        case), bit for bit; and no load relief call below Mach 0.3 limits the command (the limit is at or above the
 *        angle the command asks for, read as the angle between the first two arguments of `limitAscentCommand`,
 *        wrapped below, at the call that follows each `ascentAngleLimit` call).
 *
 * Where the bounds come from: RC2's are the rule's definition (the 1e-9 rad of (ii) is above both bisections'
 * tolerance, 15° and 1° over 2^30; the 1e-6 is the margin read back through the bisection, about 2e-8 of it; the
 * 1e-4 rad and the 0.25° grid are resolution, not tuning); the figures the orchestrating session measured with the
 * rule on a scratch tree (q 4: 18.187215°, q 1: 61.089883°) are sanity in a message, not the bound. RC4's 8 s to
 * 12 s bracket that session's kicks (trial 11 T+9.00 to T+17.90 s, draw 21 T+8.98 to T+17.23 s; the angle +3.06° and
 * +3.39° when the 8 s are up); on the base trial 11's angle is −8.62° then and its kick ends T+105.21 s by the
 * hand-over, and draw 21 is lost (`evt.structuralFailure`, T+57.4 s). RC1's and RC5's numbers are recorded from the
 * base; nothing else is.
 * RC1's and RC4's Falcon 9 numbers were read again on its sourced data (S20-LV, LV-2; the owner's approval of 2026-12-23 20:07Z in docs/DECISIONS.md): 0.07 % on
 * the ceiling's angles, 26 m and 0.7 m/s on the flight; the rule itself is not touched. And on the FAA's propellant (2026-12-30, docs/VALIDATION.md §10): 0.14 %, and 115 m and 2.9 m/s.
 */
import { describe, expect, it, vi } from 'vitest';
import { DEG } from '../src/physics/constants';
import { add, cross, dot, norm, normalize, scale, sub, type Vec3 } from '../src/physics/vec3';
import { enuFrame, julianDate } from '../src/physics/orbital';
import { Simulation } from '../src/physics/simulation';
import { vehicleById } from '../src/data/vehicles';
import { VehicleModel } from '../src/physics/vehicle';
import { buildRigidVehicle, type RigidVehicleSnapshot } from '../src/physics/rigid/mass';
import { staticAeroMoment } from '../src/physics/rigid/aero';
import { RigidRuntime } from '../src/physics/rigid/runtime';
import { flightEarth } from '../src/physics/flight-earth';
import { FLIGHT_DATA } from '../src/physics/flight-data';
import { DEFAULT_DISPERSIONS, drawDispersion, type FlightDispersion } from '../src/physics/dispersion';
import { runMission } from '../src/physics/monte-carlo';
import type { AscentPhase, GuidanceInputs } from '../src/physics/guidance';
import type { MissionConfig } from '../src/types';
import { RIGID_CEILING_FREE_MACH, ascentCeilingBinds } from '../src/physics/sim/constants';
import { fleetCaseConfig, referenceCase } from './heavy/flex-matrix';

/** RC5: what the load relief's `limitAscentCommand` is handed, while `hook` is set (a pass-through otherwise). */
const relief = vi.hoisted(() => ({
  hook: undefined as undefined | ((requested: { x: number; y: number; z: number }, air: { x: number; y: number; z: number }, limitRad: number) => void),
}));
vi.mock('../src/physics/rigid/control', async (original) => {
  const m = await original<typeof import('../src/physics/rigid/control')>();
  return {
    ...m,
    limitAscentCommand: (...a: Parameters<typeof m.limitAscentCommand>) => {
      relief.hook?.(a[0], a[1], a[2]);
      return m.limitAscentCommand(...a);
    },
  };
});

// ---------------------------------------------------------------------------------------------------------------
// RC1, RC2: the function alone
// ---------------------------------------------------------------------------------------------------------------

/** Built directly, it flies at the fleet's lift-off, 2026-09-15 12:00 UTC (as tests/rigid-aero-tables.test.ts). */
const EARTH = flightEarth(julianDate(new Date(Date.UTC(2026, 8, 15, 12, 0, 0))), FLIGHT_DATA);

function standalone() {
  const vm = new VehicleModel(vehicleById('falcon9'), 1000);
  const snapshot = buildRigidVehicle(vm, { pressure: 101325, coreThrottle: 1 });
  const runtime = new RigidRuntime({ model: 'sixDof', wind: 'calm', seed: 42 }, undefined, { earth: EARTH });
  return { snapshot, runtime };
}

/** RC1: the base `f72179e`'s answers, recorded there by running this case. */
const RC1_RECORDED: [q: number, mach: number, rad: number][] = [
  [1000, 0.1, 0.001963487196646802],
  [4, 0.2, 0.2617993877991494],
  [5000, 0.8, 0.0003939555488775302],
  [22000, 0.9, 0.00008669374447577128],
  [35000, 1.5, 0.00004779719094485627],
];

describe('relief ceiling, RC1: ceiling true is today\'s function', () => {
  it('three arguments: the base\'s five values, bit for bit', () => {
    const { snapshot, runtime } = standalone();
    for (const [q, mach, rad] of RC1_RECORDED) expect.soft(runtime.ascentAngleLimit(snapshot, q, mach), `q ${q}, Mach ${mach}`).toBe(rad);
  });
  it('ceiling true: the same five, bit for bit', () => {
    const { snapshot, runtime } = standalone();
    for (const [q, mach, rad] of RC1_RECORDED) expect.soft(runtime.ascentAngleLimit(snapshot, q, mach, true), `q ${q}, Mach ${mach}`).toBe(rad);
  });
});

describe('relief ceiling, RC2: ceiling false is the trim torque\'s alone (Falcon 9, Mach 0.2)', () => {
  const MACH = 0.2;
  const { snapshot, runtime } = standalone();
  const moment = (q: number, angle: number) => staticAeroMoment(snapshot.aero, MACH, q, angle, snapshot.cg);
  const margin = moment(1000, runtime.ascentAngleLimit(snapshot, 1000, MACH));
  const within = margin * (1 + 1e-6);
  /** the moment per pascal at its peak, found on a 0.01° grid from 0° to 90° (the moment is proportional to q) */
  let peakPerPa = 0, peakAngle = 0;
  for (let i = 0; i <= 9000; i++) {
    const a = i / 100 * DEG, m = moment(1, a);
    if (m > peakPerPa) { peakPerPa = m; peakAngle = a; }
  }
  const at90PerPa = moment(1, Math.PI / 2);

  /** (iii)'s checks: the moment at the answer within the margin, beyond it above, and nowhere above it lower down */
  function firstCrossing(q: number, answer: number, about = '') {
    expect(answer, `q ${q}: above 15° (${(answer / DEG).toFixed(6)}°${about})`).toBeGreaterThan(snapshot.aero.validAngleRad);
    expect(answer, `q ${q}: below 90°`).toBeLessThan(Math.PI / 2);
    expect(moment(q, answer), `q ${q}: the moment at the answer, ${(answer / DEG).toFixed(6)}°`).toBeLessThanOrEqual(within);
    expect(moment(q, answer + 1e-4), `q ${q}: the moment 1e-4 rad beyond the answer`).toBeGreaterThan(margin);
    const above: number[] = [];
    for (let deg = 0; deg * DEG <= answer; deg += 0.25) if (moment(q, deg * DEG) > within) above.push(deg);
    expect(above, `q ${q}: angles below the answer whose moment exceeds the margin`).toEqual([]);
  }

  it('the margin read back is positive and the torque binds below 15° at 1,000 Pa', () => {
    expect(margin).toBeGreaterThan(0);
    expect(runtime.ascentAngleLimit(snapshot, 1000, MACH)).toBeLessThan(snapshot.aero.validAngleRad);
  });
  it('(i) q 0: Math.PI', () => {
    expect(runtime.ascentAngleLimit(snapshot, 0, MACH, false)).toBe(Math.PI);
  });
  it('(ii) q 1,000: within 1e-9 rad of the ceiling true value', () => {
    const today = runtime.ascentAngleLimit(snapshot, 1000, MACH, true);
    expect(Math.abs(runtime.ascentAngleLimit(snapshot, 1000, MACH, false) - today)).toBeLessThanOrEqual(1e-9);
  });
  // the figures in the names are sanity, shown in the messages, not a bound
  it.each([[4, 18.187215], [1, 61.089883]])('(iii) q %d: the first crossing above 15° (about %f°)', (q, aboutDeg) => {
    firstCrossing(q, runtime.ascentAngleLimit(snapshot, q, MACH, false), `; about ${aboutDeg}° measured with the rule`);
  });
  it('(iv) the trap: the moment at 90° within the margin, the peak not; the answer is the first crossing below the peak', () => {
    const q = margin / ((peakPerPa + at90PerPa) / 2);
    expect(peakAngle, 'the peak lies below 90°').toBeLessThan(Math.PI / 2 - 5 * DEG);
    expect(moment(q, Math.PI / 2), 'at 90°').toBeLessThanOrEqual(margin);
    expect(moment(q, peakAngle), 'at the peak').toBeGreaterThan(margin);
    const answer = runtime.ascentAngleLimit(snapshot, q, MACH, false);
    expect(answer, 'not Math.PI').not.toBe(Math.PI);
    expect(answer, `below the peak's ${(peakAngle / DEG).toFixed(2)}°`).toBeLessThan(peakAngle);
    firstCrossing(q, answer);
  });
  it('(v) a q at which the torque holds every angle: Math.PI', () => {
    const q = margin / (2 * peakPerPa);
    expect(runtime.ascentAngleLimit(snapshot, q, MACH, false)).toBe(Math.PI);
  });
  it('(vi) no table: Math.PI where margin >= perSinAngle, else Math.asin(margin / perSinAngle)', () => {
    const bare: RigidVehicleSnapshot = { ...snapshot, aero: { ...snapshot.aero, table: undefined } };
    const coefficient = bare.aero.normalSlopePerRad + Math.max(...bare.aero.cdMach.map(([, cd]) => cd), 0);
    const perSinAngleAt = (q: number) => q * bare.aero.referenceArea * coefficient * norm(sub(bare.aero.cpBody, bare.cg));
    const qEdge = margin / perSinAngleAt(1);
    const qLow = qEdge / 1.5, qHigh = qEdge * 2;
    expect(margin, 'q low: margin >= perSinAngle').toBeGreaterThanOrEqual(perSinAngleAt(qLow));
    expect(runtime.ascentAngleLimit(bare, qLow, MACH, false), 'q low').toBe(Math.PI);
    const expected = Math.asin(margin / perSinAngleAt(qHigh));
    expect(expected, 'q high: beyond the 15° ceiling').toBeGreaterThan(bare.aero.validAngleRad);
    // the margin is read back through a bisection (about 2e-8 of it short): its asin to 1e-7 rad
    expect(Math.abs(runtime.ascentAngleLimit(bare, qHigh, MACH, false) - expected), 'q high').toBeLessThanOrEqual(1e-7);
  });
  it('(vii) the narrow peak: only angles near the peak exceed the margin; the answer is the first crossing just below it', () => {
    // the peak on the 0.25° grid from 0° to 90°, and its moment per pascal
    let peak = 0, peakDeg = 0;
    for (let deg = 0; deg <= 90; deg += 0.25) {
      const m = moment(1, deg * DEG);
      if (m > peak) { peak = m; peakDeg = deg; }
    }
    const side = Math.max(moment(1, (peakDeg - 3) * DEG), moment(1, (peakDeg + 3) * DEG));
    const q = margin / ((peak + side) / 2);
    for (const deg of [70, 80, 90]) expect(moment(q, deg * DEG), `q ${q}: the moment at ${deg}° (the peak ${peakDeg}°)`).toBeLessThanOrEqual(margin);
    expect(moment(q, peakDeg * DEG), `q ${q}: the moment at the peak, ${peakDeg}°`).toBeGreaterThan(margin);
    const answer = runtime.ascentAngleLimit(snapshot, q, MACH, false);
    expect(answer, 'not Math.PI').not.toBe(Math.PI);
    expect(answer, `above the peak − 3°, ${peakDeg - 3}° (${(answer / DEG).toFixed(6)}°)`).toBeGreaterThan((peakDeg - 3) * DEG);
    expect(answer, `below the peak, ${peakDeg}°`).toBeLessThan(peakDeg * DEG);
    firstCrossing(q, answer);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// RC3 to RC5: flights
// ---------------------------------------------------------------------------------------------------------------

/** The Falcon 9 reference mission, as tests/heavy/monte-carlo-matrix.ts builds it. */
const reference = (): MissionConfig => {
  const cfg = fleetCaseConfig(referenceCase('falcon9')!);
  return { ...cfg, guidance: { ...cfg.guidance, ...RECORDED_KICK } };
};
/** The six-DOF pitch-over the flights below were recorded on. The vehicle's own is 3° since 2026-12-24 (the ascent plan); the rule under test does not turn on it. */
const RECORDED_KICK = { kickAngle: 3.5, maxTurnRate: 0.3 };
const SEED = 20260919;

/** A six-DOF simulation as `flyRun` of src/physics/monte-carlo.ts builds it. */
const simulationOf = (cfg: MissionConfig, dispersion?: FlightDispersion) =>
  new Simulation(cfg, { headless: true, equations: false, rigidOptions: { recordLoop: false }, ...(dispersion ? { dispersion } : {}) });

interface LimitCall { q: number; mach: number; ceiling: unknown; answer: number }
/** Wrap the flight's `ascentAngleLimit`, recording every call. */
function recordLimits(sim: Simulation): LimitCall[] {
  const runtime = sim.rigidRuntime!, calls: LimitCall[] = [];
  const original = runtime.ascentAngleLimit.bind(runtime);
  runtime.ascentAngleLimit = (...a: Parameters<RigidRuntime['ascentAngleLimit']>) => {
    const answer = original(...a);
    calls.push({ q: a[1], mach: a[2] ?? 0, ceiling: a[3], answer });
    return answer;
  };
  return calls;
}

describe('relief ceiling, RC3: the simulation lifts the ceiling below Mach 0.3 and only there', () => {
  it('the nominal flight in the crosswind, to T+40 s', { timeout: 60_000 }, () => {
    expect.soft(RIGID_CEILING_FREE_MACH, 'RIGID_CEILING_FREE_MACH').toBe(0.3);
    const sim = simulationOf(runMission({ ...reference(), dynamics: { model: 'sixDof', wind: 'crosswind', seed: SEED } }, 'standard'));
    const calls = recordLimits(sim);
    while (!sim.done && sim.state.t < 40) sim.step(sim.suggestedDt());
    expect(calls.length, 'the load relief is evaluated').toBeGreaterThan(0);
    expect(calls[0].q, 'the first call: above 500 Pa').toBeGreaterThan(500);
    const wrong = calls.filter((c) => c.ceiling !== (c.mach >= RIGID_CEILING_FREE_MACH));
    expect.soft(wrong.length, `calls whose fourth argument is not mach >= ${RIGID_CEILING_FREE_MACH} (the first: Mach ${wrong[0]?.mach}, ${String(wrong[0]?.ceiling)})`).toBe(0);
    expect.soft(calls.some((c) => c.ceiling === false), 'a call with false').toBe(true);
    expect.soft(calls.some((c) => c.ceiling === true), 'a call with true').toBe(true);
  });
  it('the edge, which no flight lands on: ascentCeilingBinds is true from the constant up', () => {
    expect.soft(ascentCeilingBinds(RIGID_CEILING_FREE_MACH), 'at the constant').toBe(true);
    expect.soft(ascentCeilingBinds(RIGID_CEILING_FREE_MACH - 1e-12), 'the constant − 1e-12').toBe(false);
    expect.soft(ascentCeilingBinds(0), '0').toBe(false);
    expect.soft(ascentCeilingBinds(0.2999), '0.2999').toBe(false);
    expect.soft(ascentCeilingBinds(0.3001), '0.3001').toBe(true);
    expect.soft(ascentCeilingBinds(Infinity), 'Infinity').toBe(true);
  });
});

interface Update { t: number; phase: AscentPhase; angleDeg: number }

/** atan2(vGround·ĥ, vGround·n̂), n̂ = plumb, ĥ = normalize(ĉ × n̂), ĉ = normalize(r̂ × d̂), d̂ the plan's azimuth in enuFrame(r) (tests/kick-backstop.test.ts). */
function downrangeAngle(inp: GuidanceInputs, azimuth: number): number {
  const { east, north, up } = enuFrame(inp.r);
  const d = add(scale(north, Math.cos(azimuth)), scale(east, Math.sin(azimuth)));
  const n = inp.plumb!, c = normalize(cross(up, d)), h = normalize(cross(c, n));
  return Math.atan2(dot(inp.vGround!, h), dot(inp.vGround!, n));
}

/** Fly to T+`until` s, each guidance update's phase and downrange angle recorded. */
function flyRecorded(cfg: MissionConfig, until: number, dispersion: FlightDispersion) {
  const sim = simulationOf(cfg, dispersion);
  const params = sim.cfg.guidance, az = sim.plan.azimuthRotating, updates: Update[] = [];
  const update = sim.guidance.update.bind(sim.guidance);
  sim.guidance.update = (inp: GuidanceInputs) => {
    const cmd = update(inp);
    updates.push({ t: inp.t, phase: cmd.phase, angleDeg: downrangeAngle(inp, az) / DEG });
    return cmd;
  };
  while (!sim.done && sim.state.t < until) sim.step(sim.suggestedDt());
  return { sim, params, updates };
}

function judgeKick(name: string, flight: ReturnType<typeof flyRecorded>) {
  const { params, updates } = flight;
  const start = updates.findIndex((u) => u.phase === 'kick');
  expect(start, `${name}: the kick begins`).toBeGreaterThanOrEqual(0);
  const began = updates[start].t;
  const durationUp = updates.find((u, i) => i >= start && u.t - began >= params.kickDuration);
  expect(durationUp, `${name}: the kick's ${params.kickDuration} s pass in the flight`).toBeDefined();
  expect.soft(durationUp!.angleDeg, `${name}: the downrange angle at T+${durationUp!.t.toFixed(2)} s, the kick's duration up`).toBeGreaterThan(0);
  const endAt = updates.findIndex((u, i) => i > start && u.phase !== 'kick');
  const last = updates[updates.length - 1];
  expect(endAt, `${name}: the kick has not ended by T+${last.t.toFixed(1)} s (the angle ${last.angleDeg.toFixed(2)}°)`).toBeGreaterThan(start);
  const end = updates[endAt], told = `${name}: the kick T+${began.toFixed(2)} to T+${end.t.toFixed(2)} s`;
  expect(end.phase, `${told}, ends on its end test`).toBe('gravityTurn');
  expect(end.t - began, told).toBeGreaterThanOrEqual(8);
  expect(end.t - began, told).toBeLessThanOrEqual(12);
}

describe('relief ceiling, RC4: the two flights', () => {
  it('(a) trial 11 of the navigation set ends its kick on its end test, and PEG engages by T+170 s', { timeout: 120_000 }, () => {
    const cfg = runMission({ ...reference(), dynamics: { model: 'sixDof', wind: 'crosswind', seed: SEED, explicitGuidance: { law: 'peg' }, navigation: { grade: 'tactical' } } }, 'peg');
    const flight = flyRecorded(cfg, 30, drawDispersion(vehicleById('falcon9'), DEFAULT_DISPERSIONS, 1, 11).dispersion);
    expect(flight.params.kickAngle, 'the six-DOF kick angle').toBe(3.5);
    expect(flight.params.kickDuration, 'the kick duration').toBe(8);
    judgeKick('trial 11', flight);
    const { sim } = flight;
    while (!sim.done && sim.state.t < 170) sim.step(sim.suggestedDt());
    expect.soft(sim.events.map((e) => e.key), 'by T+170 s').toContain('evt.guidanceEngaged');
    expect.soft(sim.events.filter((e) => e.severity === 'fail').map((e) => `${e.key} T+${e.t.toFixed(1)} s`), 'events of severity fail').toEqual([]);
    expect.soft(sim.state.status, `the status at T+${sim.state.t.toFixed(1)} s`).toBe('ascent');
  });
  it('(b) draw 21, standard law, ends its kick on its end test and is flying at T+75 s', { timeout: 60_000 }, () => {
    const cfg = runMission({ ...reference(), dynamics: { model: 'sixDof', wind: 'crosswind', seed: SEED } }, 'standard');
    const flight = flyRecorded(cfg, 75, drawDispersion(vehicleById('falcon9'), DEFAULT_DISPERSIONS, 1, 21).dispersion);
    expect(flight.params.kickAngle, 'the six-DOF kick angle').toBe(3.5);
    expect(flight.params.kickDuration, 'the kick duration').toBe(8);
    judgeKick('draw 21', flight);
    const { sim } = flight;
    expect.soft(sim.events.filter((e) => e.severity === 'fail').map((e) => `${e.key} T+${e.t.toFixed(1)} s`), 'events of severity fail').toEqual([]);
    expect.soft(sim.state.status, `the status at T+${sim.state.t.toFixed(1)} s`).toBe('ascent');
    expect.soft(sim.state.t, 'flown to T+75 s').toBeGreaterThanOrEqual(75);
  });
});

/**
 * RC5: the base `f72179e`'s state at the first step at or after T+60 s, recorded there by running this case. The last
 * figure of six of them moved on 2026-12-24, by 3e-13 of the state at most: the command's turn limit rounds otherwise.
 */
const RC5_RECORDED = {
  t: 60.00999999999646,
  r: { x: -406949.2992736798, y: 5599776.056722552, z: 3036033.476913145 },
  v: { x: -523.2540669278225, y: 227.21288857110636, z: 151.07980673850622 },
  attitudeQ: { w: 0.553416505326992, x: 0.18072177927175967, y: -0.17040123633903673, z: 0.7950051753181464 },
  mass: 395588.2352817934,
};

describe('relief ceiling, RC5: what must not move', () => {
  it('the nominal flight in calm air to T+60 s: the base\'s state, bit for bit; the relief never limits below Mach 0.3', { timeout: 60_000 }, () => {
    const sim = simulationOf(runMission({ ...reference(), dynamics: { model: 'sixDof', wind: 'calm', seed: SEED } }, 'standard'));
    const calls = recordLimits(sim);
    const relieved: { mach: number; askedRad: number; limitRad: number }[] = [];
    const angle = (a: Vec3, b: Vec3) => Math.acos(Math.max(-1, Math.min(1, dot(normalize(a), normalize(b)))));
    relief.hook = (requested, air, limitRad) => relieved.push({ mach: calls[calls.length - 1]?.mach ?? NaN, askedRad: angle(requested, air), limitRad });
    try {
      while (!sim.done && sim.state.t < 60) sim.step(sim.suggestedDt());
    } finally {
      relief.hook = undefined;
    }
    const s = sim.state;
    expect.soft(s.t, 't').toBe(RC5_RECORDED.t);
    for (const k of ['x', 'y', 'z'] as const) {
      expect.soft(s.r[k], `r.${k}`).toBe(RC5_RECORDED.r[k]);
      expect.soft(s.v[k], `v.${k}`).toBe(RC5_RECORDED.v[k]);
    }
    for (const k of ['w', 'x', 'y', 'z'] as const) expect.soft(s.rigid!.attitudeQ[k], `attitudeQ.${k}`).toBe(RC5_RECORDED.attitudeQ[k]);
    expect.soft(s.mass, 'mass').toBe(RC5_RECORDED.mass);
    expect(relieved.length, 'one limitAscentCommand call per ascentAngleLimit call').toBe(calls.length);
    const low = relieved.filter((c) => c.mach < 0.3);
    expect(low.length, 'load relief calls below Mach 0.3').toBeGreaterThan(0);
    const bound = low.filter((c) => c.limitRad < c.askedRad);
    expect(bound.map((c) => `Mach ${c.mach.toFixed(3)}: asks ${(c.askedRad / DEG).toFixed(2)}°, limit ${(c.limitRad / DEG).toFixed(2)}°`), 'calls below Mach 0.3 that limit the command').toEqual([]);
  });
});
