/**
 * The standard ascent guidance's plan of the burn ahead, over every stage still to fly.
 *
 * The vertical channel used to be planned on the acceleration of the stage that was burning, as if it would last to the
 * orbit. A first stage near its cut-off pulls four times what the next one starts with, so the same climb asked for a nose
 * near level before the stages part and at the pitch limit after: the nose fell and rose by 15 to 40 deg at every staging.
 * Here the nose turns at one rate in inertial space through all the stages: its pitch above the horizon of now is
 *
 *   ψ(τ) = ψ₀ + (ψ₁ − ψ₀)·τ/T,
 *
 * near enough the linear tangent law PEG flies, and the horizon turns away under it as the stack goes downrange. The two
 * ends are the ones that bring the stack to the insertion height and climb rate when its horizontal speed reaches the
 * insertion speed. They are found by flying the plan ahead, in the plane, over a round Earth, with each stage's own thrust,
 * mass and staging gap, and correcting it (Gauss–Newton).
 */
import { flightMath as Math } from '../astro/base/flight-math';
import { MU_EARTH, R_EARTH } from './constants';
import type { EngineEvent, EngineSpec } from '../types';
import { boosterCutoffAt, coreLevelBeside, engineMassFlow, finalStretches, type HeldBurn, heldFrom, VehicleModel } from './vehicle';

/** A stretch of the burn ahead: constant thrust, or thrust held at the acceleration limit, or a coast (a0 0). */
export interface PlanSegment { /** acceleration at its start, m/s² */ a0: number; /** exhaust velocity, m/s */ ve: number; /** s */ tb: number; /** held at `a0` */ held: boolean }

/** The flight in its plane: radius, climb rate and horizontal speed, m and m/s. */
export interface PlanState { r: number; vz: number; vh: number }

/** Where a plan is to end: at the radius `r`, m, a height off by `off` weighing one, with the climb rate and the horizontal speed `at` gives for the radius it does end at, m/s. */
export interface PlanTarget { r: number; off?: number; at: (r: number) => { vz: number; vh: number } }

/** The least share of its thrust an engine is throttled to: 1 where it cannot be. */
const leastOf = (e: EngineSpec): number => e.solid ? 1 : e.minThrottle ?? 1;

/** What is left to burn, stage by stage, from `t` on, the acceleration limit `cap` (0: none) held by the engines that throttle, the last stage at the share of its thrust `held` gives. */
export function burnAhead(vehicle: VehicleModel, t: number, cap: number, held?: HeldBurn): PlanSegment[] {
  const out: PlanSegment[] = [], act = vehicle.active;
  if (!act) return out;
  let mass = vehicle.totalMass();
  let fairing = vehicle.fairingAttached && vehicle.spec.fairing ? vehicle.spec.fairing.mass + vehicle.escapeTowerMass : 0;
  const coast = (tb: number): void => { if (tb > 0) out.push({ a0: 0, ve: 0, tb, held: false }); };
  /** A burn of `prop` kg at a thrust and a flow: free until the limit, held at it down to the `least` share of its thrust, then at that. */
  const burn = (thrust: number, flow: number, prop: number, least: number): void => {
    if (!(flow > 0) || !(prop > 0) || !(mass > prop)) return;
    const ve = thrust / flow, end = mass - prop, full = cap > 0 && least < 1 ? thrust / cap : 0;
    const from = Math.min(mass, Math.max(end, full)), to = Math.min(from, Math.max(end, full * least));
    if (mass > from) out.push({ a0: thrust / mass, ve, tb: (mass - from) / flow, held: false });
    if (from > to) out.push({ a0: cap, ve, tb: ve / cap * Math.log(from / to), held: true });
    if (to > end) out.push({ a0: thrust * least / to, ve, tb: (to - end) / (flow * least), held: false });
    mass = end;
  };
  /** How long the spent stage's tail-off, as a burn at full thrust, takes out of the staging gap, s. */
  let tailing = 0;
  for (const st of vehicle.stages) {
    if (!st.attached || st.index < act.index || st.spec.isSpacecraft) continue;
    const below = vehicle.stages[st.index - 1], level = st.index > 0 && st.index === vehicle.lastLauncherIndex && held && held.from === undefined ? held.share : 1;
    let e: EngineSpec = st.spec.engine, engines = e.count * st.engineFraction * level;
    // the staging gap still ahead; a hot-staged stage has none
    if (st !== act) coast(st.spec.hotStage ? 0 : (st.spec.sepDelay ?? 2) + (st.spec.ignitionDelay ?? 2) - (st.index - 1 === act.index && (below.cutoff || below.burnedOut) ? Math.min(t - below.cutoffTime + tailing, st.spec.sepDelay ?? 2) : 0));
    else if (!st.ignited) coast((st.spec.ignitionDelay ?? 2) - (below && !below.attached ? t - below.sepTime : 0));
    // the fairing goes early in the burn ahead, on the first stage or soon after it: the plan flies without it throughout, and makes no step where it goes
    if (fairing > 0) { mass -= fairing; fairing = 0; }
    let prop = st.cutoff || st.burnedOut ? 0 : vehicle.usablePropellant(st);
    const left = st.propellant - prop, coreFlow = engines * engineMassFlow(e), coreThrust = engines * e.thrustVac;
    // A solid motor that has just burnt out still has its tail-off to give, until the stage above parts from it: a short burn at full thrust, taken out of the
    // staging gap. Counted as nothing, the Zefiro 9's 45 m/s were asked of the AVUM+, a minute longer of its burn, and the plan was thrown over for the
    // seconds until they had come. A liquid engine's, a quarter as long, and a strap-on's, which the core burns on after, are left out.
    if (e.solid && st === act && (st.cutoff || st.burnedOut) && coreThrust > 0) {
      const above = vehicle.stages[st.index + 1], parts = above?.attached ? st.cutoffTime + (above.spec.sepDelay ?? (above.spec.hotStage ? 0 : 2)) : Infinity;
      const spent = Math.max(0, vehicle.tailoffDeltaV(t, 0, mass) - vehicle.tailoffDeltaV(parts, 0, mass)) * mass * coreFlow / coreThrust;
      tailing = spent / coreFlow;
      burn(coreThrust, coreFlow, spent, 1);
      mass += spent; // it is in `left`, which goes with the stage
    }
    // strap-ons, each group from its own ignition to its own burnout or cut-off, the core throttled while any burns; a core that runs dry first stages with them all
    const lit = t + out.reduce((sum, g) => sum + g.tb, 0);
    let groups = st.boosters.filter((b) => b.attached && !b.burnedOut && vehicle.usableBoosterPropellant(b) > 0).map((b) => {
      const n = b.spec.count * b.spec.engine.count, flow = n * engineMassFlow(b.spec.engine), from = b.ignited ? 0 : Math.max(0, (b.spec.igniteAt ?? 0) - lit);
      // its levels to the end of its load, each with the time it is held to: one, or its final thrust stage's
      let dry = 0;
      const levels = finalStretches(b.spec.finalThrust, b.spec.engine, vehicle.usableBoosterPropellant(b) * b.spec.count, flow).map((s) => ({ level: s.level, to: from + (dry += s.propellant / (flow * s.level)) }));
      const tb = Math.min(dry, Math.max(0, boosterCutoffAt(b.spec) - (b.ignited ? b.commandClock : lit + from)));
      return { thrust: n * b.spec.engine.thrustVac, least: leastOf(b.spec.engine), flow, from, to: from + tb, levels, parts: b.spec.sepDelay ?? 2, mass: (b.spec.dryMass + b.propellant) * b.spec.count };
    });
    const last = Math.max(...groups.map((g) => g.to + g.parts)), rise = st.spec.throttleUpAfterBoosters;
    for (const b of st.boosters) if (b.attached && (b.burnedOut || vehicle.usableBoosterPropellant(b) <= 0)) mass -= (b.spec.dryMass + b.propellant) * b.spec.count;
    let t0 = 0, clock = st.ignited ? st.commandClock : lit;
    while (groups.length) {
      const at = (g: typeof groups[number]) => g.levels.find((l) => l.to > t0) ?? g.levels[g.levels.length - 1];
      const burning = groups.filter((g) => g.from <= t0 && g.to > t0).map((g) => ({ g, now: at(g).level })), level = burning.length ? coreLevelBeside(st.spec) : 1, lasts = coreFlow > 0 ? prop / (coreFlow * level) : Infinity;
      const d = Math.min(lasts, ...groups.map((g) => (g.from > t0 ? g.from : Math.min(g.to, at(g).to)) - t0)), core = coreFlow * level;
      const flow = burning.reduce((sum, { g, now }) => sum + g.flow * now, core), beside = coreThrust * level, thrust = burning.reduce((sum, { g, now }) => sum + g.thrust * now, beside);
      burn(thrust, flow, flow * d, burning.reduce((sum, { g, now }) => sum + g.thrust * Math.min(now, g.least), beside * leastOf(e)) / (thrust || 1));
      prop -= core * d; t0 += d; clock += level * d;
      for (const { g, now } of burning) g.mass -= g.flow * now * d;
      const on = groups.filter((g) => d < lasts && g.to > t0);
      for (const g of groups) if (!on.includes(g)) mass -= g.mass;
      groups = on;
    }
    // a stage cut off by its clock leaves the rest of its load in it
    const loaded = st.spec.cutoffAt === undefined ? prop : Math.min(prop, Math.max(0, st.spec.cutoffAt - clock) * coreFlow);
    let toBurn = loaded, at = (st.ignited ? t - st.ignitionTime : 0) + t0, dropped = 0;
    // engines shut down or shifted to another mixture on its way, and spent batteries dropped
    const events: (EngineEvent & { drops?: number })[] = (st.spec.engineEvents ?? []).slice(st.engineEventsDone ?? 0);
    for (const j of (st.spec.jettisons ?? []).slice(st.jettisonsDone ?? 0)) if (j.part === 'batteries') events.push({ t: j.t, drops: j.mass });
    for (const event of events.sort((a, b) => a.t - b.t)) {
      const until = Math.max(0, event.t - at) * engines * engineMassFlow(e);
      if (until >= toBurn) break;
      burn(engines * e.thrustVac, engines * engineMassFlow(e), until, leastOf(e));
      toBurn -= until; at = Math.max(at, event.t);
      engines = Math.max(0, engines - (event.shutdown?.filter((i) => !st.shutEngines?.includes(i)).length ?? 0) * level);
      e = { ...e, ...event.mixture };
      if (event.drops) { mass -= event.drops; dropped += event.drops; }
    }
    // the last of it as the stage's programme has it: the core up again after its strap-ons, a tank dropped, the final thrust stage
    const thrust = engines * e.thrustVac, flow = engines * engineMassFlow(e), up = last > -Infinity && rise ? { at: lit + last + rise.delay, from: coreLevelBeside(st.spec) } : vehicle.throttleUp(st);
    const stretches = VehicleModel.burnStretches(st, lit + t0, toBurn + (prop - loaded), flow, up);
    for (const s of held?.from !== undefined && st.index > 0 && st.index === vehicle.lastLauncherIndex ? heldFrom(stretches, flow, held.from - lit - t0, held.share) : stretches) {
      const now = Math.min(s.propellant, toBurn);
      burn(thrust * s.level, flow * s.level, now, Math.min(1, leastOf(e) / s.level));
      toBurn -= now;
      if (now === s.propellant) { mass -= s.drops; dropped += s.drops; }
    }
    mass -= st.spec.dryMass - dropped + left + prop - loaded;
  }
  return out;
}

/** The pitch line: `p0` now and `p1` after `span` s, above the horizon of now, rad, held as flown between `min` and `max` above the horizon of the moment. */
export interface PitchLine {
  p0: number; p1: number; span: number; min: number; max: number;
  /** where the nose is now, rad above the horizon, and the fastest it is swung toward the line, rad/s; absent, it is on the line */
  nose?: number; rate?: number;
}

/**
 * Where a pitch line takes the stack: its state when the horizontal speed is there or the tanks are dry, the time of that, s, the horizontal speed then
 * still short, m/s, how far the horizon has turned, rad, and the least radius it sinks to on the way, m (Infinity: it only climbs), with the horizontal speed there.
 */
export interface PlanEnd extends PlanState { t: number; short: number; turned: number; low: number; lowSpeed: number }

/** The line's pitch above the horizon of the moment, `t` s on, the horizon turned by `turned` rad since. */
function pitchAt(line: PitchLine, t: number, turned: number): number {
  return Math.max(line.min, Math.min(line.max, line.p0 + (line.p1 - line.p0) * Math.max(0, Math.min(1, t / line.span)) + turned));
}

/** The longest step of the plan's flight, s, and the most steps a stretch of it takes: a kick stage burns for most of an hour. */
const PLAN_STEP = 6, PLAN_STEPS = 48;

/** Fly the pitch line from `from` until the horizontal speed is what `speed` asks for at the radius, or the burn ahead is over. */
export function flyPlan(from: PlanState, burn: readonly PlanSegment[], line: PitchLine, speed: (r: number) => number): PlanEnd {
  // Flown some hundred times a second of flight: written out in numbers, with nothing made on the way. The functions and the constant used at every step are
  // read once: Vitest looks an import up anew at each use, which took two thirds of this function's time there.
  const { sin, cos } = Math, most = Math.max, least = Math.min, mu = MU_EARTH;
  const { p0, span, min, max } = line, dp = line.p1 - p0, swing = line.rate ?? Infinity, held = line.nose !== undefined;
  let { r, vz, vh: v } = from, t = 0, turned = 0, nose = line.nose ?? 0, low = Infinity, lowSpeed = 0;
  /** The line's pitch above the horizon of now, `at` s on, that horizon turned by `turn` rad. */
  const wanted = (at: number, turn: number): number => most(min, least(max, p0 + dp * most(0, least(1, at / span)) + turn)) - turn;
  for (const g of burn) {
    const n = most(1, least(PLAN_STEPS, Math.ceil(g.tb / PLAN_STEP))), h = g.tb / n, half = h / 2, reach = swing * half, reaches = swing * h;
    const accel = (tau: number): number => g.a0 === 0 ? 0 : g.held ? g.a0 : g.a0 / (1 - least(0.999, tau * g.a0 / g.ve));
    for (let i = 0; i < n; i++) {
      // the state's rates at the step's start, then those at its middle, which the step is flown on
      const a0 = accel(i * h), pitch0 = (held ? nose : wanted(t, turned)) + turned;
      const vz0 = a0 * sin(pitch0) - mu / (r * r) + v * v / r, vh0 = a0 * cos(pitch0) - vz * v / r;
      const rm = r + vz * half, zm = vz + vz0 * half, hm = v + vh0 * half, tm = turned + v / r * half;
      const am = accel((i + 0.5) * h), want = wanted(t + half, tm), pitch = (held ? most(nose - reach, least(nose + reach, want)) : want) + tm;
      const vzm = am * sin(pitch) - mu / (rm * rm) + hm * hm / rm, vhm = am * cos(pitch) - zm * hm / rm, turn = hm / rm;
      const next = v + vhm * h, after = g.a0 > 0 ? speed(r + zm * h) - next : 1;
      if (after <= 0) {
        const before = speed(r) - v, f = before > 0 ? before / (before - after) : 0;
        return { r: r + zm * h * f, vz: vz + vzm * h * f, vh: v + (next - v) * f, t: t + h * f, short: 0, turned: turned + turn * h * f, low, lowSpeed };
      }
      if (held) nose = most(nose - reaches, least(nose + reaches, wanted(t + h, turned + turn * h)));
      r += zm * h; vz += vzm * h; v = next; t += h; turned += turn * h;
      if (vz < 0 && r < low) { low = r; lowSpeed = v; }
    }
  }
  return { r, vz, vh: v, t, short: speed(r) - v, turned, low, lowSpeed };
}

/** The apoapsis altitude of a state, m. */
export function apoapsisOf(s: PlanState): number {
  const v2 = s.vz * s.vz + s.vh * s.vh, a = 1 / (2 / s.r - v2 / MU_EARTH), h = s.r * s.vh;
  return a > 0 ? a * (1 + Math.sqrt(Math.max(0, 1 - h * h / (MU_EARTH * a)))) - R_EARTH : Infinity;
}

/** The speed the burn ahead gives from `from` s into it over the next `span` s, m/s. */
export function speedAhead(burn: readonly PlanSegment[], from: number, span: number): number {
  let t = 0, dv = 0;
  for (const g of burn) {
    const a = Math.max(from - t, 0), b = Math.min(from + span - t, g.tb);
    if (b > a && g.a0 > 0) dv += g.held ? g.a0 * (b - a) : g.ve * Math.log((1 - Math.min(0.999, a * g.a0 / g.ve)) / (1 - Math.min(0.999, b * g.a0 / g.ve)));
    t += g.tb;
  }
  return dv;
}

/** How long the burn ahead takes to give a speed, s: all of it where it cannot. */
export function timeFor(burn: readonly PlanSegment[], dv: number): number {
  let t = 0, left = dv;
  for (const g of burn) {
    const gives = g.a0 === 0 ? 0 : g.held ? g.a0 * g.tb : -g.ve * Math.log(1 - Math.min(0.999, g.tb * g.a0 / g.ve));
    if (g.a0 > 0 && gives >= left) return t + (g.held ? left / g.a0 : g.ve / g.a0 * (1 - Math.exp(-left / g.ve)));
    left -= gives;
    t += g.tb;
  }
  return t;
}

/** Miss that weighs one, of the height, m, and of the climb rate, m/s: near orbital speed either moves the orbit's apsides by about as much. */
const HEIGHT_SCALE = 5e3, CLIMB_SCALE = 6;
/** How far a correction may take either end of the line from the plan before it at the weight of one, rad: near the cut-off, where no turn can mend a height, the plan stays. */
const LINE_SCALE = 0.05;
/** How far past the pitch limits an end of the line lies at the weight of one, rad: past them it only steepens the line between, and with both ends there it moves nothing. */
const LIMIT_SCALE = 0.5;
/** How far inside a pitch limit the nearer end is taken back to when both lie past it, rad. */
const INSIDE = 0.01;
/** The furthest a correction moves either end, rad. */
const LONGEST_STEP = 0.35;

/**
 * A plan made at `t0`: its line, the time to go and where it ends, the horizon turning at `turn` rad/s; `sought`: when it was last looked for afresh, s;
 * `miss`: how far it ends from its target, the sum of the squares of its two misses.
 */
export interface AscentPlan { t0: number; line: PitchLine; turn: number; end: PlanEnd; sought: number; miss: number }

/** The pitch the plan asks for at `t`, above the horizon of then, rad. */
export const plannedPitch = (p: AscentPlan, t: number): number => pitchAt(p.line, t - p.t0, p.turn * (t - p.t0));

/** A plan that misses its target by more than this is looked for afresh as well. */
export const LOST = 1;
/** Then how long it is kept before the next look, s. */
const SEEK_AGAIN = 10;
/** Below this height the air slows and may stop a stack that sinks into it on its way to an orbit, m. It is counted from the equatorial radius, as every height of the plan: above the ground it is about 17 km more at Plesetsk. The plan knows no air. */
const AIR_TOP = 90e3;

/** The plan from `from` at `t` to `target`, starting from the one before it, the pitch held between `min` and `max`, rad, the nose swung from where it is (`nose`, rad above the horizon) at `rate` rad/s at most. */
export function planAscent(t: number, from: PlanState, burn: readonly PlanSegment[], target: PlanTarget, min: number, max: number, before?: AscentPlan, nose?: number, rate?: number): AscentPlan {
  const square = (x: number): number => x * x;
  const past = (p: number): number => Math.max(0, p - max) + Math.min(0, p - min);
  const off = target.off ?? HEIGHT_SCALE, speed = (r: number): number => target.at(r).vh;
  const missed = (e: PlanEnd): [number, number] => [(e.r - target.r) / off, (e.vz - target.at(e.r).vz) / CLIMB_SCALE];
  /** A flight that falls to the Earth's centre, of a stage far too weak for its load, ends in no number: it misses by more than any. */
  const miss = (e: PlanEnd): number => { const m = missed(e).reduce((sum, x) => sum + square(x), 0); return m < Infinity ? m : Infinity; };
  /**
   * Corrects a line, `rounds` times at most; `held`: it is pulled to where it starts. Over a burn that has come out longer or shorter the line is stretched
   * between the same two ends, or, `steady`, it turns on at the rate it had.
   */
  const correct = (start: PitchLine, held: boolean, rounds: number, steady = false): AscentPlan => {
    let { p0, p1, span } = start, at1 = start.p1;
    const fly = (a: number, b: number): PlanEnd => flyPlan(from, burn, { p0: a, p1: b, span, min, max, nose, rate }, speed);
    const cost = (e: PlanEnd, a: number, b: number): number[] => [
      ...missed(e),
      held ? (a - start.p0) / LINE_SCALE : 0, held ? (b - at1) / LINE_SCALE : 0,
      past(a) / LIMIT_SCALE, past(b + e.turned) / LIMIT_SCALE];
    const size = (c: readonly number[]): number => c.reduce((sum, x) => sum + x * x, 0);
    let end = fly(p0, p1), damping = 1e-3;
    for (let k = 0; k < rounds; k++) {
      const c = cost(end, p0, p1), d = 1e-3;
      const da = cost(fly(p0 + d, p1), p0 + d, p1), db = cost(fly(p0, p1 + d), p0, p1 + d);
      let aa = 0, ab = 0, bb = 0, ga = 0, gb = 0;
      for (let i = 0; i < c.length; i++) { const ja = (da[i] - c[i]) / d, jb = (db[i] - c[i]) / d; aa += ja * ja; ab += ja * jb; bb += jb * jb; ga += ja * c[i]; gb += jb * c[i]; }
      let better = false;
      for (let tries = 0; tries < 5 && !better; tries++) {
        const A = aa * (1 + damping) + 1e-6, B = bb * (1 + damping) + 1e-6, det = A * B - ab * ab;
        const step = (x: number): number => Math.max(-LONGEST_STEP, Math.min(LONGEST_STEP, x));
        const n0 = p0 - step((B * ga - ab * gb) / det), n1 = p1 - step((A * gb - ab * ga) / det), e = fly(n0, n1);
        if (size(cost(e, n0, n1)) < size(c)) { p0 = n0; p1 = n1; end = e; better = true; damping = Math.max(1e-6, damping / 10); } else damping *= 10;
      }
      if (!better) break;
      // the line spans the burn it was flown over
      if (Math.abs(end.t - span) > 1e-3 * span) {
        const longer = Math.max(1, end.t) / span;
        if (steady) { p1 = p0 + (p1 - p0) * longer; at1 = start.p0 + (at1 - start.p0) * longer; }
        span = Math.max(1, end.t); end = fly(p0, p1);
      }
      if (Math.abs(end.r - target.r) < 50 && Math.abs(end.vz - target.at(end.r).vz) < 0.5) break;
    }
    return { t0: t, line: { p0, p1, span, min, max, nose, rate }, turn: from.vh / from.r, end, sought: t, miss: miss(end) };
  };
  /** When the next coast ahead begins, s from now: a burn that has to run past it ends much later than one that ends before it. */
  const coast = burn.findIndex((g, i) => i > 0 && g.a0 === 0), nextCoast = coast < 0 ? Infinity : burn.slice(0, coast).reduce((sum, g) => sum + g.tb, 0);
  let kept: AscentPlan | undefined;
  /**
   * How far a line looked for afresh is from its target; for a stack that climbs, one that arrives by a dive through the air is no answer. Electron's second stage a
   * few metres a second short of its orbit, the kick stage makes up for it in minutes, and the line that arrived sank to the ground and rose again: the nose was put
   * 15° down. Where nothing arrives, the nearest is taken as it always was: a stack too heavy for its orbit falls whatever is done. A stack that sinks already has no
   * way on that does not go lower (H3 at 73 km with an engine out), and is judged as it always was.
   */
  const far = (p: AscentPlan): number => { const m = miss(p.end); return m < LOST && from.vz > 0 && p.end.low < R_EARTH + AIR_TOP ? Infinity : m; };
  /** How far a fresh line turns the nose from the plan it would replace, at the weight a correction is held by. */
  const aside = (p: AscentPlan): number => square((Math.max(min, Math.min(max, p.line.p0)) - Math.max(min, Math.min(max, kept!.line.p0))) / LINE_SCALE);
  if (before) {
    const dt = t - before.t0, turned = before.turn * dt, { p0, p1, span } = before.line;
    const start = p0 + (p1 - p0) * Math.min(1, dt / span) + turned, end = p1 + turned, last = end + before.end.turned - turned;
    // with both ends past the same limit neither moves the flight: the line is brought back to where one does
    const over = Math.min(start, last) - max, under = min - Math.max(start, last), back = over > 0 ? -over - INSIDE : under > 0 ? under + INSIDE : 0;
    const carried: PitchLine = { p0: start + back, p1: end + back, span: Math.max(1, span - dt), min, max };
    kept = correct(carried, true, 3);
    // Vega-C's Zefiro 9 falls a metre a second short of the orbit, and the plan ends on the AVUM+, 42 s later and at 0.07 g: stretched over that, the line
    // keeps the nose up for as long, and each correction makes the burn longer still
    if (!(miss(kept.end) < LOST) && kept.end.t > nextCoast) {
      const steady = correct(carried, true, 20, true);
      if (miss(steady.end) < LOST) kept = steady;
    }
    kept.sought = before.sought;
    if (miss(kept.end) < LOST || t - before.sought < SEEK_AGAIN) return kept;
  }
  // With no plan, or one gone astray: corrected from lines that run from limit to limit. A stack that climbs fast has two
  // answers, one level and one that passes over the height and falls back to it, and one that ends on a kick stage has
  // two more; from the wrong side of them the corrections only stray further. Kept is the one that gets there on the
  // least propellant, or else the nearest. Where none gets there and a coast is on the way, they are looked for again at a steady turn.
  // With a plan to go on from, a line is weighed by how far it turns the nose from it as well: a plan 5 km off its height is not
  // worth a nose thrown up by 17 to 24° and brought back, as Vega-C's was in the Zefiro 9's burn and at the end of it.
  const level = Math.max(1, timeFor(burn, speed(target.r) - from.vh)), turning = level * (from.vh + speed(target.r)) / 2 / from.r;
  let best: AscentPlan | undefined;
  for (const steady of [false, true]) {
    if (best && (far(best) < LOST || !(best.end.t > nextCoast))) break;
    for (const a of [1, 0.5, 0]) for (const b of [0, 0.5, 1]) {
      const p = correct({ p0: min + (max - min) * a, p1: min + (max - min) * b - turning, span: level, min, max }, false, 20, steady);
      const its = far(p), least = best ? far(best) : Infinity;
      if (!best || (kept ? its + aside(p) < least + aside(best) : its < LOST && least < LOST ? p.end.t < best.end.t : its < (steady ? LOST : least))) best = p;
    }
  }
  if (kept && !(far(best!) + aside(best!) < miss(kept.end) / 4)) { kept.sought = t; return kept; }
  return best!;
}
