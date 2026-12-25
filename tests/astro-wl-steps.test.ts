/**
 * The point-mass step schedule (plan S20-WL, Task 1; Task 3 (k), answers 27 (ก) and 28 (ก)), written to the interface
 * before the code exists:
 *
 * `astro-wl: the step schedule's events`: eight flights in point mass, each flown with `sim.step(sim.suggestedDt())`
 * from the clock's start to T+1,500 s or the flight's end, whichever comes first, as pre-check C flew them (past the
 * first step that leaves `ascent` and the final cut-off's tail-off; so that E3 sees Proton's third stage separate), and
 * Apollo 11's AS-506 ascent to T+700 s; every state logged before the first step and after each, and every instant
 * computed from the specs and those logs, never from where the steps end:
 *   E1  each known instant after T+0 lies within 1e-6 s of a step end: start-up ends, tail-off ends while attached,
 *       thrust-step and ramp ends, commanded cut-offs and hot lights (the command clock, interpolated), engine events and
 *       jettisons, timed fairings, the strap-on throttle step;
 *   E1b the strap-on throttle step's first clamped step, and the step in which an engine event's or a jettison's counter
 *       moves, start within 1e-6 s of the instant; a timed fairing goes at a step end in [instant, instant + 1e-6 s];
 *   E2  each depletion's step ends within 1e-6 s of t_d = t_start + (u0 − tailoffReserve(e, flow))/flow, and its
 *       `cutoffTime` (`burnoutTime`) and cut-off event are there too; a commanded cut-off the same against its
 *       command-clock instant;
 *   E3  each separation with a delay above 0 after a depletion or a commanded cut-off is due (the new `stageSep` or
 *       `boosterSep` in `sim.pending`) and happens at t_d + delay within 1e-6 s;
 *   E4  on the rows whose first stage lights before T+0, `evt.liftoff` is at T+0 within 1e-9 s at the flight's own step,
 *       and under `sim.step(Math.min(sim.suggestedDt(), 0.1 / k))` for k = 2 and 4;
 *   E5  a placard fairing: the jettison step end meets `sim.staging.fairingReleased` on its own state (ρ the flight's
 *       `sim.earth.density`), the step end before does not, and the binding quantity's crossing, linear between the two
 *       step ends, is within 1e-6 s before the jettison step end;
 *   E6  (U, directly) a `VehicleModel` stage whose step leaves its usable propellant above the tail-off reserve by less
 *       than flow × 1e-6 s sets `burnedOut` at that step.
 * Pre-check C (docs/development/reports/W-L-precheck-C.md, §A) measured today's code failing E1 on 8 of 9 flights (0.01
 * to 0.1 s), E1b on 6 (0.05 to 0.2 s), E2 on every flight (0.063 to 0.24 s), E3 (0.021 to 0.22 s), E4 (+0.1 s; 0.05 and
 * 0.025 s), E5 (the step end before already meets the rule) and E6 (one step late on AS-506's S-II), and the fixes of
 * (k) passing with 3.4e-12, 3.4e-12, 0, 1.1e-13, 1.9e-14 s and a crossing 1.0e-7 s before.
 *
 * `astro-wl: the sub-step count`: `Simulation`'s option `pointMassSubsteps` (the interface, "Callers and messages"):
 * (i) a count of 1 flies the step-halving case's Falcon 9 to T+500 s bit for bit as without it, and a count that is not
 * an integer of at least 1 throws RangeError; (ii) the integrator's own error, each row on the flight's own undivided
 * schedule with k = 1, 8 and 64 sub-steps: at T+120, 300 and 500 s the position at k = 1 within 5 cm of k = 64 and at
 * k = 8 within 2 mm of it, and at T+500 s the position at k = 1 at least 1e-6 m from k = 64 (an option that is ignored
 * gives 0). Pre-check C §B, over 59 runs at 30 alignments of the step grid with and without a stand-in of (d)'s density
 * step at 86 km: k = 1 at most 2.63 cm, k = 8 at most 0.48 mm, k = 1 at T+500 s at least 2.8e-5 m. No ratio is asserted.
 */
import { describe, expect, it } from 'vitest';
import { Simulation } from '../src/physics/simulation';
import { VehicleModel, TAILOFF_SPAN, THRUST_STEP_RAMP_S, boosterCutoffAt, engineMassFlow, engineStartupS, engineTailoffS } from '../src/physics/vehicle';
import { FAIRING_ALTITUDE_FLOOR, FAIRING_HEAT_FLUX_LIMIT, FAIRING_Q_LIMIT } from '../src/physics/sim/constants';
import { DEFAULT_FAILURE, DEFAULT_GUIDANCE, guidanceForVehicle } from '../src/physics/defaults';
import { launchWindows } from '../src/physics/mission';
import { orbitById } from '../src/data/orbits';
import { siteById } from '../src/data/sites';
import { VEHICLES, vehicleById } from '../src/data/vehicles';
import { watchMissionSettings } from '../src/ui/watch-missions';
import { allCases, caseKey, LAUNCH_TIME } from './fleet-harness';
import type { Vec3 } from '../src/physics/vec3';
import type { EngineSpec, MissionConfig, OrbitSpec } from '../src/types';

// ---- the flights

/** The step-halving case's Falcon 9 to the ISS (tests/integrator-convergence.test.ts, "the point-mass step schedule: halving the step"). */
function f9iss(): MissionConfig {
  return {
    vehicleId: 'falcon9', satelliteId: 'starlink', siteId: 'cape', orbit: orbitById('iss'),
    launchTime: new Date(Date.UTC(2026, 8, 15, 12, 0, 0)), guidance: { ...DEFAULT_GUIDANCE }, failure: { ...DEFAULT_FAILURE },
    boosterRecovery: false,
  } as MissionConfig;
}

/** A fleet row by `flyCase`'s configuration (copied from tests/fleet-harness.ts:181-191). */
function fleetRow(key: string): MissionConfig {
  const c = allCases().find((x) => caseKey(x) === key);
  if (!c) throw new Error(`no fleet row ${key}`);
  const spec = VEHICLES.find((v) => v.id === c.vehicle)!;
  const orbit = orbitById(c.orbit);
  const window = orbit.raanMode === 'free' ? undefined : launchWindows(orbit, siteById(c.site), LAUNCH_TIME, 1)[0];
  return {
    vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit,
    launchTime: window?.time ?? LAUNCH_TIME,
    guidance: guidanceForVehicle(spec, DEFAULT_GUIDANCE, undefined, c.mass),
    guidanceResolved: true,
    failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass,
  };
}

/** Apollo 11's Saturn V AS-506 ascent as the watch mission flies it, point mass (pre-check C's `configFor('apollo11')`). */
function apollo11(): MissionConfig {
  const s = watchMissionSettings('apollo11');
  return {
    vehicleId: s.vehicleId, satelliteId: s.satelliteId, siteId: s.siteId, orbit: s.orbit as OrbitSpec, launchTime: s.launchTime,
    padId: s.padId, payloadMassOverride: s.payloadMass, guidance: guidanceForVehicle(vehicleById(s.vehicleId), undefined, 'pointMass'),
    guidanceResolved: true, failure: s.failure, boosterRecovery: false, dynamics: { model: 'pointMass', wind: 'calm', seed: 1 },
  } as MissionConfig;
}

/** The events case's rows; `liquidFirst`: its first stage lights before T+0 (E4); `until`: flown to that time (or the flight's end). */
const ROWS: { name: string; cfg: () => MissionConfig; liquidFirst: boolean; until: number }[] = [
  { name: 'the step-halving case\'s Falcon 9 to the ISS', cfg: f9iss, liquidFirst: true, until: 1500 },
  { name: 'ariane64/gto/50', cfg: () => fleetRow('ariane64/gto/50'), liquidFirst: false, until: 1500 },
  { name: 'vegac/sso/50', cfg: () => fleetRow('vegac/sso/50'), liquidFirst: false, until: 1500 },
  // the only row whose core throttles at a time of its own (`throttleWithBoostersAfter`), down a ramp and up again
  { name: 'angaraa5/gto/50', cfg: () => fleetRow('angaraa5/gto/50'), liquidFirst: true, until: 1500 },
  { name: 'soyuz21b/leo/50', cfg: () => fleetRow('soyuz21b/leo/50'), liquidFirst: true, until: 1500 },
  { name: 'falconheavy/leo/50', cfg: () => fleetRow('falconheavy/leo/50'), liquidFirst: true, until: 1500 },
  { name: 'protonm/gto/50', cfg: () => fleetRow('protonm/gto/50'), liquidFirst: true, until: 1500 },
  { name: 'Apollo 11\'s AS-506 to T+700 s', cfg: apollo11, liquidFirst: true, until: 700 },
];

// ---- the log

type BoosterLog = { att: boolean; ign: boolean; bo: boolean; u: number; lvl: number; stop: number; bot: number; st: number; cc: number };
type StageLog = {
  att: boolean; ign: boolean; co: boolean; bo: boolean; u: number; lvl: number; stop: number; cot: number; it: number; st: number;
  cc: number; ee: number; jd: number; n: number; engine: EngineSpec; b: BoosterLog[];
};
type Snap = {
  t: number; status: string; alt: number; va: number; r: Vec3; fair: boolean; s: StageLog[];
  pend: { label: string; t: number }[]; ne: number;
};

function snap(sim: Simulation): Snap {
  const v = sim.vehicle;
  return {
    t: sim.state.t, status: sim.state.status, alt: sim.state.altitude, va: sim.state.airspeed, r: { ...sim.state.r }, fair: v.fairingAttached,
    s: v.stages.map((st) => ({
      att: st.attached, ign: st.ignited, co: st.cutoff, bo: st.burnedOut, u: v.usablePropellant(st), lvl: st.level, stop: st.stopLevel,
      cot: st.cutoffTime, it: st.ignitionTime, st: st.startTime, cc: st.commandClock, ee: st.engineEventsDone ?? 0, jd: st.jettisonsDone ?? 0,
      n: VehicleModel.enginesRunning(st), engine: st.spec.engine,
      b: st.boosters.map((b) => ({ att: b.attached, ign: b.ignited, bo: b.burnedOut, u: v.usableBoosterPropellant(b), lvl: b.level,
        stop: b.stopLevel, bot: b.burnoutTime, st: b.startTime, cc: b.commandClock })),
    })),
    pend: sim.pending.map((p) => ({ label: p.label, t: p.t })), ne: sim.events.length,
  };
}

/** A row flown and logged, before the first step and after each, to `until` or the flight's end, whichever comes first. */
function flyLogged(cfg: MissionConfig, until: number): { sim: Simulation; snaps: Snap[] } {
  const sim = new Simulation(cfg, { headless: true });
  const snaps: Snap[] = [snap(sim)];
  let guard = 0;
  while (!sim.done && sim.state.t < until && guard++ < 400_000) {
    sim.step(sim.suggestedDt());
    snaps.push(snap(sim));
  }
  return { sim, snaps };
}

// ---- the events case

const BOUND = 1e-6;
const fmt = (x: number) => (Number.isFinite(x) ? x.toExponential(2) : String(x));

function eventsCase(row: (typeof ROWS)[number]) {
  const { sim, snaps } = flyLogged(row.cfg(), row.until);
  const T = snaps.map((x) => x.t), last = T[T.length - 1];
  const v = sim.vehicle;
  /** distance from `t` to the nearest step end */
  const near = (t: number) => {
    let lo = 0, hi = T.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    return Math.min(Math.abs(T[lo] - t), Math.abs(T[hi] - t));
  };
  /** the logged state at `t`: the last step end at or before it */
  const at = (t: number) => { let i = 0; while (i < snaps.length - 1 && snaps[i + 1].t <= t + 1e-9) i++; return snaps[i]; };
  /** the events logged in step j → j + 1 */
  const stepEvents = (j: number) => sim.events.slice(snaps[j].ne, snaps[j + 1].ne);
  /** the mission time at which a command clock reaches `c`, interpolated between step ends */
  const clockTime = (get: (x: Snap) => number, c: number) => {
    for (let j = 0; j + 1 < snaps.length; j++) {
      const a = get(snaps[j]), b = get(snaps[j + 1]);
      if (a < c - 1e-9 && b >= c - 1e-9 && b > a) return snaps[j].t + (c - a) * (snaps[j + 1].t - snaps[j].t) / (b - a);
      if (Math.abs(a - c) <= 1e-9) return snaps[j].t;
    }
    return NaN;
  };

  const E1: string[] = [], E1b: string[] = [], E2: string[] = [], E3: string[] = [], E4: string[] = [], E5: string[] = [];
  let instants = 0, depletions = 0;
  /** E1: a known instant after T+0, inside the flown span */
  const instant = (kind: string, t: number) => {
    if (!(t > 0 && t <= last)) return;
    instants++;
    const d = near(t);
    if (!(d <= BOUND)) E1.push(`${kind} at ${t.toFixed(6)} s: ${fmt(d)} s from a step end`);
  };
  const within = (list: string[], what: string, got: number, want: number) => {
    if (!(Math.abs(got - want) <= BOUND)) list.push(`${what}: ${fmt(got - want)} s`);
  };

  v.stages.forEach((stage, i) => {
    const spec = stage.spec;
    const next = v.stages[i + 1];
    const firstIgnited = snaps.find((x) => x.s[i].ign);
    // start-up ends, at every (re)start while the stage burns
    const starts = new Set<number>();
    for (const x of snaps) if (x.s[i].ign && Number.isFinite(x.s[i].st)) starts.add(x.s[i].st);
    for (const s0 of starts) {
      const tE = s0 + engineStartupS(at(s0).s[i].engine), y = at(tE).s[i];
      if (y.att && y.ign && !y.co && !y.bo) instant(`start-up end, stage ${i + 1} ${spec.id}`, tE);
    }
    // tail-off ends while attached, from each cut-off
    for (let j = 0; j + 1 < snaps.length; j++) {
      const a = snaps[j].s[i], b = snaps[j + 1].s[i];
      if (!((!a.co && b.co) || (!a.bo && b.bo))) continue;
      const tE = b.cot + TAILOFF_SPAN * engineTailoffS(b.engine), y = at(tE - 1e-6).s[i];
      if (y.att && y.stop > 0) instant(`tail-off end, stage ${i + 1} ${spec.id}`, tE);
    }
    // a commanded cut-off and the hot light ahead of it, on the command clock
    if (spec.cutoffAt !== undefined) {
      instant(`commanded cut-off, stage ${i + 1} ${spec.id}`, clockTime((x) => x.s[i].cc, spec.cutoffAt));
      if (next?.spec.hotStage) instant(`hot light, stage ${i + 2} ${next.spec.id}`, clockTime((x) => x.s[i].cc, spec.cutoffAt - next.spec.hotStage.leadS));
    }
    // the strap-on throttle step: its instant (E1) and its first clamped step (E1b)
    if (spec.throttleWithBoosters !== undefined && firstIgnited) {
      const ig = firstIgnited.s[i].it, tE = ig + (spec.throttleWithBoostersAfter ?? 20), y = at(tE).s[i];
      if (y.b.some((b) => b.att && b.ign && !b.bo)) {
        instant(`strap-on throttle step, stage ${i + 1} ${spec.id}`, tE);
        let from = NaN;
        for (let j = 0; j + 1 < snaps.length; j++) {
          if (snaps[j].t > ig + engineStartupS(spec.engine) + 1 && snaps[j + 1].s[i].lvl <= spec.throttleWithBoosters + 1e-12) { from = snaps[j].t; break; }
        }
        // the core's way up again after them, both its ends (`throttleUpAfterBoosters`)
        const up = spec.throttleUpAfterBoosters, gone = Math.max(...at(last).s[i].b.map((b) => (b.att ? NaN : b.bot)));
        if (up) for (const [end, since] of [['starts', up.delay], ['ends', up.delay + up.ramp]] as const) instant(`the core's way up ${end}, stage ${i + 1} ${spec.id}`, gone + since);
        // at its level when the ramp is over, if it has one (`throttleWithBoostersRamp`)
        within(E1b, `strap-on throttle step, stage ${i + 1} ${spec.id}: its first clamped step starts`, from, tE + (spec.throttleWithBoostersRamp ?? 0));
      }
    }
    // engine events and jettisons: the instant (E1) and the step in which the stage's counter moves (E1b)
    for (const [kind, list, count] of [
      ['engine event', spec.engineEvents ?? [], (x: Snap) => x.s[i].ee],
      ['jettison', spec.jettisons ?? [], (x: Snap) => x.s[i].jd],
    ] as const) {
      if (!firstIgnited) continue;
      (list as readonly { t: number }[]).forEach((item, idx) => {
        const tE = firstIgnited.s[i].it + item.t, y = at(tE).s[i];
        if (!(y.ign && !y.co && !y.bo)) return;
        instant(`${kind} +${item.t} s, stage ${i + 1} ${spec.id}`, tE);
        let from = NaN;
        for (let j = 0; j + 1 < snaps.length; j++) if (count(snaps[j]) <= idx && count(snaps[j + 1]) > idx) { from = snaps[j].t; break; }
        within(E1b, `${kind} +${item.t} s, stage ${i + 1} ${spec.id}: the step that acts on it starts`, from, tE);
      });
    }
    // the core's cut-off: a depletion (E2) or a command (E2 against the clock), and the separation after it (E3)
    for (let j = 0; j + 1 < snaps.length; j++) {
      const a = snaps[j].s[i], b = snaps[j + 1].s[i];
      if (!(!a.bo && b.bo)) continue;
      const t0 = snaps[j].t, t1 = snaps[j + 1].t;
      let tI: number, how: string;
      if (spec.cutoffAt !== undefined && b.cc >= spec.cutoffAt - 1e-9 && b.cc > a.cc) {
        tI = t0 + (spec.cutoffAt - a.cc) * (t1 - t0) / (b.cc - a.cc); how = 'commanded cut-off';
      } else {
        const flow = b.n * engineMassFlow(b.engine) * b.lvl;
        tI = t0 + (a.u - VehicleModel.tailoffReserve(b.engine, flow)) / flow; how = 'depletion';
        depletions++;
      }
      const what = `${how}, stage ${i + 1} ${spec.id} (t_d ${tI.toFixed(6)} s)`;
      within(E2, `${what}: the step's end`, t1, tI);
      within(E2, `${what}: cutoffTime`, b.cot, tI);
      const evt = stepEvents(j).find((e) => e.key === 'evt.meco' || e.key === 'evt.stageCutoff');
      if (!evt) E2.push(`${what}: no evt.meco or evt.stageCutoff in its step`);
      else within(E2, `${what}: ${evt.key}`, evt.t, tI);
      if (next) {
        const delay = next.spec.sepDelay ?? (next.spec.hotStage ? 0 : 2);
        if (delay > 0) separation(E3, `${what}, separated ${delay} s on`, j, tI + delay, 'stageSep', 'evt.stageSep', (x) => x.s[i].att);
      }
      break;
    }
    // the strap-on groups
    stage.boosters.forEach((bs, g) => {
      const be = bs.spec.engine;
      const s0 = snaps.find((x) => x.s[i].b[g].ign && Number.isFinite(x.s[i].b[g].st))?.s[i].b[g].st;
      if (s0 !== undefined) instant(`start-up end, strap-ons ${i + 1}.${g + 1} ${bs.spec.id}`, s0 + engineStartupS(be));
      for (const step of bs.spec.thrustSteps ?? []) {
        if (step.level <= 0) continue;
        instant(`thrust step ${step.t}, strap-ons ${i + 1}.${g + 1} ${bs.spec.id}`, clockTime((x) => x.s[i].b[g].cc, step.t));
        instant(`thrust ramp end ${step.t}, strap-ons ${i + 1}.${g + 1} ${bs.spec.id}`, clockTime((x) => x.s[i].b[g].cc, step.t + THRUST_STEP_RAMP_S));
      }
      const cAt = boosterCutoffAt(bs.spec);
      if (Number.isFinite(cAt)) instant(`commanded cut-off, strap-ons ${i + 1}.${g + 1} ${bs.spec.id}`, clockTime((x) => x.s[i].b[g].cc, cAt));
      for (let j = 0; j + 1 < snaps.length; j++) {
        const a = snaps[j].s[i].b[g], b = snaps[j + 1].s[i].b[g];
        if (!(!a.bo && b.bo)) continue;
        const t0 = snaps[j].t, t1 = snaps[j + 1].t;
        let tI: number, how: string;
        if (Number.isFinite(cAt) && b.cc >= cAt - 1e-9 && b.cc > a.cc) {
          tI = t0 + (cAt - a.cc) * (t1 - t0) / (b.cc - a.cc); how = 'commanded cut-off';
        } else {
          // per booster, as `propellant` is
          const flow = be.count * engineMassFlow(be) * b.lvl;
          tI = t0 + (a.u - VehicleModel.tailoffReserve(be, flow)) / flow; how = 'depletion';
          depletions++;
        }
        const what = `${how}, strap-ons ${i + 1}.${g + 1} ${bs.spec.id} (t_d ${tI.toFixed(6)} s)`;
        within(E2, `${what}: the step's end`, t1, tI);
        within(E2, `${what}: burnoutTime`, b.bot, tI);
        const evt = stepEvents(j).find((e) => e.key === 'evt.boosterBurnout');
        if (!evt) E2.push(`${what}: no evt.boosterBurnout in its step`);
        else within(E2, `${what}: evt.boosterBurnout`, evt.t, tI);
        const tE = b.bot + TAILOFF_SPAN * engineTailoffS(be), y = at(tE - 1e-6).s[i].b[g];
        if (y.att && b.stop > 0) instant(`tail-off end, strap-ons ${i + 1}.${g + 1} ${bs.spec.id}`, tE);
        const delay = bs.spec.sepDelay ?? 2;
        if (delay > 0) separation(E3, `${what}, separated ${delay} s on`, j, tI + delay, 'boosterSep', 'evt.boosterSep', (x) => x.s[i].b[g].att);
        break;
      }
    });
  });

  /** E3: due in `sim.pending` (new in the cut-off's step) and done at `due`, where the element does separate in the flown span */
  function separation(list: string[], what: string, j: number, due: number, label: string, key: string, attached: (x: Snap) => boolean) {
    let k = -1;
    for (let m = j + 1; m + 1 < snaps.length; m++) if (attached(snaps[m]) && !attached(snaps[m + 1])) { k = m; break; }
    if (k < 0) return;
    const fresh = snaps[j + 1].pend.filter((p) => p.label === label && !snaps[j].pend.some((q) => q.label === p.label && q.t === p.t));
    if (fresh.length === 0) list.push(`${what}: no new ${label} in sim.pending after its step`);
    else {
      const best = fresh.reduce((x, y) => (Math.abs(y.t - due) < Math.abs(x.t - due) ? y : x));
      within(list, `${what}: due in sim.pending`, best.t, due);
    }
    within(list, `${what}: the step end at which it is detached`, snaps[k + 1].t, due);
    const evt = stepEvents(k).find((e) => e.key === key);
    if (evt) within(list, `${what}: ${key}`, evt.t, due);
  }

  // the fairing: timed (E1, E1b) or on the placard (E5)
  const f = sim.vehicleSpec.fairing;
  const jj = snaps.findIndex((x, j) => j + 1 < snaps.length && x.fair && !snaps[j + 1].fair);
  if (f) {
    let timed: number | undefined;
    if (f.sepTime !== undefined) timed = f.sepTime;
    else if (f.sepAfterIgnition) {
      const rs = v.stages.findIndex((s) => s.spec.id === f.sepAfterIgnition!.stage);
      const lit = rs >= 0 ? snaps.find((x) => x.s[rs].ign) : undefined;
      if (lit) timed = lit.s[rs].it + f.sepAfterIgnition.delay;
    }
    if (timed !== undefined) {
      instant('timed fairing', timed);
      if (jj < 0) E1b.push('timed fairing: never jettisoned');
      else {
        const tJ = snaps[jj + 1].t;
        if (!(tJ >= timed && tJ <= timed + BOUND)) E1b.push(`timed fairing: jettisoned at a step end ${fmt(tJ - timed)} s from its instant`);
      }
    } else if (!f.sepAfterIgnition) {
      // a placard fairing
      if (jj < 0) E5.push('placard fairing: never jettisoned');
      else try {
        const rule = (x: Snap) => {
          const rho = sim.earth.density(x.t, x.r), q = 0.5 * rho * x.va * x.va, hf = 0.5 * rho * x.va ** 3;
          return { t: x.t, alt: x.alt, q, hf, met: sim.staging.fairingReleased(x.alt, q, rho, x.va) };
        };
        const a = rule(snaps[jj]), b = rule(snaps[jj + 1]);
        if (!b.met) E5.push(`placard fairing: the jettison step end (${b.t.toFixed(6)} s) does not meet the rule`);
        if (a.met) E5.push(`placard fairing: the step end before (${a.t.toFixed(6)} s) already meets the rule`);
        // when each condition is first met, linear between the two step ends (−∞: met at the start, +∞: not at the end)
        const cross = (x0: number, x1: number, thr: number, rising: boolean) => {
          const ok = (x: number) => (rising ? x >= thr : x < thr);
          if (ok(x0)) return -Infinity;
          if (!ok(x1)) return Infinity;
          return a.t + (thr - x0) / (x1 - x0) * (b.t - a.t);
        };
        const floor = Math.min(f.sepAltitude, FAIRING_ALTITUDE_FLOOR), back = f.sepAltitude + 40e3;
        const tFloor = cross(a.alt, b.alt, floor, true), tBack = cross(a.alt, b.alt, back, true);
        const tPlacard = Math.max(cross(a.hf, b.hf, FAIRING_HEAT_FLUX_LIMIT, false), cross(a.q, b.q, FAIRING_Q_LIMIT, false));
        const tc = Math.max(tFloor, Math.min(tPlacard, tBack));
        if (!(b.t - tc >= 0 && b.t - tc <= BOUND)) E5.push(`placard fairing: the binding crossing is ${fmt(b.t - tc)} s before the jettison step end`);
      } catch (err) {
        E5.push(`placard fairing: ${String(err)}`);
      }
    }
  }

  // E4: the release at T+0, at the flight's own step and under the capped loop for k = 2 and 4
  if (row.liquidFirst) {
    const release = (s: Simulation) => s.events.find((e) => e.key === 'evt.liftoff')?.t ?? NaN;
    const own = release(sim);
    if (!(Math.abs(own) <= 1e-9)) E4.push(`the flight's own step: evt.liftoff at ${fmt(own)} s`);
    for (const k of [2, 4]) {
      const capped = new Simulation(row.cfg(), { headless: true });
      let guard = 0;
      while (!capped.state.liftoff && capped.state.t < 5 && guard++ < 10_000) capped.step(Math.min(capped.suggestedDt(), 0.1 / k));
      const t = release(capped);
      if (!(Math.abs(t) <= 1e-9)) E4.push(`step min(suggestedDt, 0.1/${k}): evt.liftoff at ${fmt(t)} s`);
    }
  }

  expect(depletions, 'every row has a depletion').toBeGreaterThan(0);
  expect(instants, 'every row has a known instant after T+0').toBeGreaterThan(0);
  expect.soft(E1, 'E1: known instants within 1e-6 s of a step end').toEqual([]);
  expect.soft(E1b, 'E1b: where the flight acts on them').toEqual([]);
  expect.soft(E2, 'E2: depletions and commanded cut-offs').toEqual([]);
  expect.soft(E3, 'E3: separations after them').toEqual([]);
  expect.soft(E4, 'E4: the release at T+0 within 1e-9 s').toEqual([]);
  expect.soft(E5, 'E5: the placard fairing').toEqual([]);
}

describe('astro-wl: the step schedule\'s events', () => {
  for (const row of ROWS) it(row.name, { timeout: 60_000 }, () => eventsCase(row));

  it('E6: a stage whose step leaves less than flow × 1e-6 s above its tail-off reserve sets burnedOut at that step', () => {
    for (const id of ['falcon9', 'ariane64', 'soyuz21b']) {
      const vm = new VehicleModel(vehicleById(id), 1000);
      const st = vm.stages[0];
      // lit long enough before for the start-up to be over, then one step at full level
      vm.igniteStage(st, -10);
      const e = st.spec.engine, dt = 0.1;
      const flow = VehicleModel.enginesRunning(st) * engineMassFlow(e);
      const reserve = VehicleModel.tailoffReserve(e, flow);
      // usable propellant: the reserve, the step's burn, and half of flow × 1e-6 s more
      st.propellant += reserve + flow * dt + flow * 0.5e-6 - vm.usablePropellant(st);
      vm.consume(0, 1, dt);
      expect(st.level, `${id}: the step flew at full level`).toBe(1);
      expect(vm.usablePropellant(st) - reserve, `${id}: left above the reserve, kg`).toBeLessThan(flow * 1e-6);
      expect(st.burnedOut, `${id}: the sensor tripped at that step`).toBe(true);
    }
  });
});

// ---- the sub-step count

/** A row flown on its own undivided schedule to each checkpoint, its position there. */
function positions(cfg: MissionConfig, k: number, checkpoints: number[]): Vec3[] {
  const sim = new Simulation(cfg, { headless: true, pointMassSubsteps: k });
  const out: Vec3[] = [];
  for (const until of checkpoints) {
    let guard = 0;
    while (!sim.done && sim.state.t < until - 1e-9 && guard++ < 1_000_000) sim.step(Math.min(sim.suggestedDt(), until - sim.state.t));
    expect(Math.abs(sim.state.t - until), `k = ${k}: at T+${until} s`).toBeLessThanOrEqual(1e-6);
    out.push({ ...sim.state.r });
  }
  return out;
}

describe('astro-wl: the sub-step count', () => {
  it('(i) one sub-step is today\'s flight bit for bit, and a count that is not an integer of at least 1 is refused; (ii) the integrator\'s own error', { timeout: 120_000 }, () => {
    // (i) the step-halving case's Falcon 9 to T+500 s, with and without the option, step for step
    const a = new Simulation(f9iss(), { headless: true });
    const b = new Simulation(f9iss(), { headless: true, pointMassSubsteps: 1 });
    let steps = 0;
    while (!a.done && a.state.t < 500 - 1e-9 && steps++ < 1_000_000) {
      a.step(Math.min(a.suggestedDt(), 500 - a.state.t));
      b.step(Math.min(b.suggestedDt(), 500 - b.state.t));
      expect(b.state.t).toBe(a.state.t);
      expect(b.state.r).toEqual(a.state.r);
      expect(b.state.v).toEqual(a.state.v);
      expect(b.state.mass).toBe(a.state.mass);
    }
    expect(a.state.t).toBeCloseTo(500, 9);
    for (const bad of [0, -1, 0.5, 1.5, 2.000001, NaN, Infinity]) {
      expect.soft(() => new Simulation(f9iss(), { headless: true, pointMassSubsteps: bad }), `pointMassSubsteps ${bad}`).toThrow(RangeError);
    }

    // (ii) k = 1, 8 and 64 on three rows
    const CHECKPOINTS = [120, 300, 500];
    const dist = (p: Vec3, q: Vec3) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
    for (const [name, cfg] of [['the step-halving case\'s Falcon 9', f9iss], ['ariane64/gto/50', () => fleetRow('ariane64/gto/50')],
      ['vegac/sso/50', () => fleetRow('vegac/sso/50')]] as const) {
      const [x1, x8, x64] = [1, 8, 64].map((k) => positions(cfg(), k, CHECKPOINTS));
      CHECKPOINTS.forEach((until, n) => {
        expect.soft(dist(x1[n], x64[n]), `${name}, T+${until} s: k = 1 against k = 64, m`).toBeLessThanOrEqual(0.05);
        expect.soft(dist(x8[n], x64[n]), `${name}, T+${until} s: k = 8 against k = 64, m`).toBeLessThanOrEqual(2e-3);
      });
      expect.soft(dist(x1[2], x64[2]), `${name}, T+500 s: k = 1 against k = 64 (an option that is ignored gives 0), m`).toBeGreaterThanOrEqual(1e-6);
    }
  });
});
