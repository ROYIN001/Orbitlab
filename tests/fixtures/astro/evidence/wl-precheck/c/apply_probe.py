#!/usr/bin/env python3
"""Scratch instrumentation and variants for the S20 step-order measurement.

Applied to a detached worktree of c27b3754 (never to a tracked tree that is
committed). Every substitution must match exactly once. With every flag of
`__probe` at its default the instrumented tree must fly bit for bit as today's
(checked against the 27 D01 hashes).

Usage: apply_probe.py <worktree>
"""
import sys
from pathlib import Path

root = Path(sys.argv[1])


def sub(path, old, new, count=1):
    p = root / path
    s = p.read_text()
    n = s.count(old)
    if n != count:
        raise SystemExit(f"{path}: expected {count} match(es), found {n}:\n{old[:200]}")
    p.write_text(s.replace(old, new))


SIM = 'src/physics/simulation.ts'
FORCES = 'src/physics/sim/forces.ts'
VEH = 'src/physics/vehicle.ts'

# ---------------------------------------------------------------- the switch board
sub(SIM, "export { FAIRING_HEAT_FLUX_LIMIT, FAIRING_Q_LIMIT, FAIRING_ALTITUDE_FLOOR } from './sim/constants';\n",
    """export { FAIRING_HEAT_FLUX_LIMIT, FAIRING_Q_LIMIT, FAIRING_ALTITUDE_FLOOR } from './sim/constants';

/** SCRATCH (S20 step-order probe), not for commit. All defaults fly today's code. */
export const __probe: {
  /** step divisor applied inside suggestedDt to the regime's own step only (event clamps keep landing) */
  k: number; inside: boolean;
  /** L: end steps on every change known in advance (engine events, start-up end, tail-off end, ramp ends, throttle-with-boosters, depletion) */
  land: boolean;
  /** P: thrust's pressure term at each RK4 stage */
  press: boolean;
  /** D: guidance direction at each RK4 stage (peek, phase state restored), slew-limited from the step start */
  dir: boolean;
  /** Q: land the step on the throttle bucket's q crossing (predicted by secant on the previous step) */
  bucket: boolean;
  /** G: land the guidance's state-triggered phase switches (vertical->kick altitude, kick end time) */
  phase: boolean;
  /** diagnostics, not fixes: no max-Q throttle bucket (B), no acceleration limit (A) */
  nobucket: boolean; noaccel: boolean;
  /** F: land the fairing placard's crossing (secant) and decide it on the step's end state */
  fairing: boolean;
  /** S: the point mass advances its clock before propellant and staging, as the six-DOF does (separation from the cut-off, not the step start) */
  stage: boolean;
  /** E: with D, the guidance's vehicle-derived inputs (time to go, stage burn time and delta-v left, accelerations) at each stage, from the propellant advanced to it */
  inputs: boolean;
  /** diagnostic: no drag force (N) */
  nodrag: boolean;
  /** X: the held direction extrapolated linearly in time from the last two steps' directions at each RK4 stage (no extra guidance call) */
  extrap: boolean;
  /** C: today's decisions at today's steps, each step integrated with `sub` RK4 sub-steps (the controls held as today) */
  sub: number;
  /** H: the hold-down release at T-0 (a nanosecond of slack on the clock), not one prelaunch step later */
  hold: boolean;
  log: null | ((r: Record<string, unknown>) => void);
  evts: null | ((r: Record<string, unknown>) => void);
} = { k: 1, inside: false, land: false, press: false, dir: false, bucket: false, phase: false, nobucket: false, noaccel: false, fairing: false, stage: false, inputs: false, nodrag: false, extrap: false, sub: 1, hold: false, log: null, evts: null };
""")

# ---------------------------------------------------------------- suggestedDt: scale the regime step only
sub(SIM, """  suggestedDt(): number {
    const s = this.state;
    let dt: number;
""", """  suggestedDt(): number {
    const s = this.state;
    const K = __probe.inside ? __probe.k : 1;
    let dt: number;
""")
sub(SIM, "        dt = s.altitude < 100e3 ? 0.1 : 0.25;\n", "        dt = (s.altitude < 100e3 ? 0.1 : 0.25) / K;\n")
sub(SIM, "        if (s.altitude > 100e3 && this.ascent.insertionSpeed - vh < 250) dt = 0.02;\n",
    "        if (s.altitude > 100e3 && this.ascent.insertionSpeed - vh < 250) dt = 0.02 / K;\n")
sub(SIM, "        dt = aT > 0 ? Math.max(0.01, Math.min(0.5, dv / (20 * aT))) : 0.5;\n",
    "        dt = (aT > 0 ? Math.max(0.01, Math.min(0.5, dv / (20 * aT))) : 0.5) / K;\n")
sub(SIM, "      case 'coast': dt = s.altitude > 2000e3 ? 60 : s.altitude > 140e3 ? 10 : 0.5; break;\n",
    "      case 'coast': dt = (s.altitude > 2000e3 ? 60 : s.altitude > 140e3 ? 10 : 0.5) / K; break;\n")
sub(SIM, "        : Math.min(30, Math.max(1, (s.elements.period || 5400) / 300)); break;\n",
    "        : Math.min(30, Math.max(1, (s.elements.period || 5400) / 300)) / K; break;\n")
sub(SIM, "    if (s.status !== 'prelaunch' && dt > TRANSIENT_DT && this.vehicle.inTransient(s.t)) dt = TRANSIENT_DT;\n",
    """    if (s.status !== 'prelaunch' && dt > TRANSIENT_DT / K && this.vehicle.inTransient(s.t)) dt = TRANSIENT_DT / K;
    // L: every change the flight knows in advance ends a step exactly
    if (__probe.land && s.status !== 'prelaunch') {
      const gap = this.vehicle.__nextKnown(s.t) - s.t;
      if (gap > 1e-9 && gap < dt) dt = gap;
    }
    // Q: the throttle bucket's edge, q = qStart, predicted from the last step's q rate (secant)
    if (__probe.bucket && s.status === 'ascent' && this.vehicleSpec.maxQThrottle && (this.vehicle.active?.index ?? 0) === 0 && this.__qPrev) {
      const qs = this.vehicleSpec.maxQThrottle.qStart, [tp, qp] = this.__qPrev;
      const rate = s.t > tp ? (s.q - qp) / (s.t - tp) : 0;
      if (rate !== 0) {
        const gap = (qs - s.q) / rate + 1e-7;
        if (gap > 1e-7 && gap < dt) dt = gap;
      }
    }
    // G: the vertical rise ends at the pitch-over height, the kick after kickDuration (and its angle)
    if (__probe.phase && s.status === 'ascent') {
      const g = this.guidance as unknown as { phase: string; kickStart: number };
      if (g.phase === 'vertical' && s.vz > 1 && s.liftoff) {
        const gap = ((this.guidance as unknown as { params: { pitchOverAltitude: number } }).params.pitchOverAltitude - s.altitudeAGL) / s.vz + 1e-7;
        if (gap > 1e-7 && gap < dt) dt = gap;
      }
      if (g.phase === 'kick') {
        const gp = (this.guidance as unknown as { params: { kickDuration: number; kickAngle: number } }).params;
        const gap = g.kickStart + gp.kickDuration - s.t;
        if (gap > 1e-6 && gap < dt) dt = gap;
        else if (gap <= 1e-6 && this.__angPrev) {
          const a1 = this.__kickAngle(), [tp, ap] = this.__angPrev;
          const rate = s.t > tp ? (a1 - ap) / (s.t - tp) : 0;
          if (rate > 0) {
            const g2 = (gp.kickAngle * DEG - a1) / rate + 1e-7;
            if (g2 > 1e-7 && g2 < dt) dt = g2;
          }
        }
      }
    }
    // F: the fairing placard's crossing, heat flux (log) and q, secant on the previous step
    if (__probe.fairing && this.vehicle.fairingAttached && this.vehicleSpec.fairing && s.liftoff && this.__fairPrev && s.status !== 'prelaunch') {
      const f = this.vehicleSpec.fairing, [tp, hp, qp] = this.__fairPrev, [h1, q1] = this.__fairNow();
      if (f.sepTime === undefined && !f.sepAfterIgnition && s.t > tp) {
        for (const [now, prev, lim] of [[h1, hp, Math.log(FAIRING_HEAT_FLUX_LIMIT)], [q1, qp, FAIRING_Q_LIMIT]] as const) {
          const rate = (now - prev) / (s.t - tp);
          if (rate < 0) { const gap = (lim - now) / rate + 1e-7; if (gap > 1e-7 && gap < dt) dt = gap; }
        }
      }
      // and the altitude floor below which no rule drops it, and the backstop above
      const alt = norm(s.r) - R_EARTH;
      for (const h of [Math.min(f.sepAltitude, FAIRING_ALTITUDE_FLOOR), f.sepAltitude + 40e3]) {
        if (s.vz > 1) { const gap = (h - alt) / s.vz + 1e-7; if (gap > 1e-7 && gap < dt) dt = gap; }
      }
    }
    if (__probe.land && this.vehicle.fairingAttached && this.vehicleSpec.fairing && s.status !== 'prelaunch') {
      const f = this.vehicleSpec.fairing;
      const ruleStage = f.sepAfterIgnition && this.vehicle.stages.find((x) => x.spec.id === f.sepAfterIgnition!.stage);
      const at = f.sepTime ?? (ruleStage && ruleStage.ignited ? ruleStage.ignitionTime + f.sepAfterIgnition!.delay : Infinity);
      const gap = at - s.t;
      if (gap > 1e-9 && gap < dt) dt = gap;
    }
""")

# ---------------------------------------------------------------- per-step log, pending-action log
sub(SIM, """  private stepOnce(dt: number, onTransition?: () => void): number {
    const s = this.state;
    if (s.status === 'failed') return 0;
    // Observe already-due transitions before integrating; a recorder must never
    // label the next physical pose with the preceding action's timestamp.
    if (this.processScheduledActions()) onTransition?.();
    if (this.isFailed()) return 0;
    // an action may have changed the regime (e.g. coast -> burn): re-clamp the step
    dt = Math.min(dt, this.suggestedDt());
""", """  /** SCRATCH probe: the discrete and threshold state a step may change. */
  __sig(): Record<string, unknown> {
    const s = this.state, v = this.vehicle, a = v.active;
    const g = this.guidance as unknown as { phase: string };
    return { st: s.status, ph: g.phase, thr: s.throttle, idx: a?.index ?? -1, fair: v.fairingAttached,
      ign: a?.ignited, co: a?.cutoff, bo: a?.burnedOut, ee: a?.engineEventsDone ?? 0, jd: a?.jettisonsDone ?? 0,
      b: a ? a.boosters.map((x) => `${x.attached ? 'A' : 'a'}${x.ignited ? 'I' : 'i'}${x.burnedOut ? 'B' : 'b'}`).join('') : '',
      alt: s.altitudeAGL, q: s.q, m: s.mass, tr: v.inTransient(s.t), T: s.thrust, pend: this.pending.length,
      hot: !!v.hotStage(), pay: v.payloadAttached };
  }
  __qPrev: [number, number] | null = null;
  __dirPrev: [number, Vec3] | null = null;
  __angPrev: [number, number] | null = null;
  __fairPrev: [number, number, number] | null = null;
  __kickAngle(): number {
    const s = this.state, up = normalize(s.r), va = sub(s.v, cross(v3(0, 0, OMEGA_EARTH), s.r)), n = norm(va);
    return n > 1 ? Math.acos(Math.max(-1, Math.min(1, dot(va, up) / n))) : 0;
  }
  __fairNow(): [number, number] {
    const s = this.state, alt = norm(s.r) - R_EARTH, at = atmosphere(Math.max(0, alt));
    const rho = this.densityFactor === undefined ? at.rho : at.rho * this.densityFactor;
    const va = norm(sub(s.v, cross(v3(0, 0, OMEGA_EARTH), s.r)));
    return [Math.log(Math.max(1e-300, 0.5 * rho * va * va * va)), 0.5 * rho * va * va];
  }

  private stepOnce(dt: number, onTransition?: () => void): number {
    const s = this.state;
    if (s.status === 'failed') return 0;
    // Observe already-due transitions before integrating; a recorder must never
    // label the next physical pose with the preceding action's timestamp.
    if (this.processScheduledActions()) onTransition?.();
    if (this.isFailed()) return 0;
    // an action may have changed the regime (e.g. coast -> burn): re-clamp the step
    dt = Math.min(dt, this.suggestedDt());
    const __t0 = s.t, __q0 = s.q, __pre = __probe.log ? this.__sig() : null;
    const __a0 = __probe.phase ? this.__kickAngle() : 0, __f0 = __probe.fairing ? this.__fairNow() : null;
""")

# the stepOnce tail: find it by its unique neighbourhood
sub(SIM, """      for (const body of this.debris) {
        const event = this.aeroEnvelopeEvents.observe(s.t, body.rigid,
          { id: `debris-${body.id}`, name: body.name, scope: 'debris' });
        if (event) this.events.push(event);
      }
    }
    this.sample();
    return dt;
  }
""", """      for (const body of this.debris) {
        const event = this.aeroEnvelopeEvents.observe(s.t, body.rigid,
          { id: `debris-${body.id}`, name: body.name, scope: 'debris' });
        if (event) this.events.push(event);
      }
    }
    this.sample();
    if (__pre) __probe.log!({ t0: __t0, dt, pre: __pre, post: this.__sig() });
    this.__qPrev = [__t0, __q0];
    this.__angPrev = [__t0, __a0];
    if (__f0) this.__fairPrev = [__t0, __f0[0], __f0[1]];
    return dt;
  }
""")
sub(SIM, """    while (!this.isFailed() && this.pending.length > 0 && this.pending[0].t <= this.state.t + 1e-9) {
      this.pending.shift()!.fn();
      changed = true;
    }
""", """    while (!this.isFailed() && this.pending.length > 0 && this.pending[0].t <= this.state.t + 1e-9) {
      const p = this.pending.shift()!;
      __probe.evts?.({ kind: 'pending', label: p.label, due: p.t, at: this.state.t });
      p.fn();
      changed = true;
    }
""")

# ---------------------------------------------------------------- depletion inside a step (log), L's split for the point mass
sub(SIM, "    if (this.rigidRuntime && active && thr.burning) {\n",
    "    if ((this.rigidRuntime || __probe.land) && active && thr.burning) {\n")
sub(SIM, """    if (thr.burning) {
      const res = this.vehicle.consume(stepStartTime, throttleCmd, dt);
""", """    if (thr.burning) {
      const __u0 = __probe.evts && active ? this.vehicle.usablePropellant(active) : 0;
      const __bu0 = __probe.evts && active ? active.boosters.map((b) => this.vehicle.usableBoosterPropellant(b)) : [];
      const res = this.vehicle.consume(stepStartTime, throttleCmd, dt);
      if (__probe.evts && active) {
        if (res.coreBurnout) {
          const e = active.spec.engine, flow = engineMassFlow(e) * VehicleModel.enginesRunning(active) * active.stopLevel;
          const lvlFlow = engineMassFlow(e) * VehicleModel.enginesRunning(active) * (thr.coreLevel || 1);
          const reserve = VehicleModel.tailoffReserve(e, lvlFlow);
          __probe.evts({ kind: 'coreBurnout', t0: stepStartTime, dt, frac: (__u0 - reserve) / (lvlFlow * dt), u0: __u0, reserve, flow, cmd: active.spec.cutoffAt !== undefined });
        }
        for (const b of res.boosterBurnout) {
          const i = active.boosters.indexOf(b), be = b.spec.engine;
          const lvlFlow = engineMassFlow(be) * be.count * (thr.boosterLevels[i] || 1);
          const reserve = VehicleModel.tailoffReserve(be, lvlFlow);
          __probe.evts({ kind: 'boosterBurnout', t0: stepStartTime, dt, frac: (__bu0[i] - reserve) / (lvlFlow * dt), name: b.spec.name });
        }
      }
""")

# ---------------------------------------------------------------- P: thrust's pressure term at each stage
sub(SIM, """      next = rk4Step(s.t, { r: s.r, v: s.v }, dt, pointMassAcceleration(thrustAccel, s.dir, mass, thr.mdot, s.t, area, false, undefined, this.densityFactor));
""", """      let thrustAt: ((alt: number, p: number) => number) | undefined;
      if (__probe.press && thr.thrust > 0) {
        const T0 = this.vehicle.thrust(s.t, 0, throttleCmd, dt).thrust, T1 = this.vehicle.thrust(s.t, P0, throttleCmd, dt).thrust;
        thrustAt = (_alt: number, p: number) => T0 - (T0 - T1) * Math.min(1, Math.max(0, p / P0));
      }
      next = rk4Step(s.t, { r: s.r, v: s.v }, dt, pointMassAcceleration(thrustAccel, __dirAt ?? s.dir, mass, thr.mdot, s.t, area, false, undefined, this.densityFactor, thrustAt));
""")
sub(FORCES, """export function pointMassAcceleration(thrustAccel: number, dir: Vec3, mass0: number, mdot: number, t0: number, area: number, useJ2: boolean, cd0?: number,
  densityFactor?: number) {
  return (t: number, r: Vec3, v: Vec3): Vec3 => {
    const rm = norm(r);
    const alt = rm - R_EARTH;
    let a = useJ2 ? gravityJ2(r) : gravity(r);
    const m = Math.max(1, mass0 - mdot * (t - t0));
    if (thrustAccel > 0) {
      const T = thrustAccel * mass0; // thrust force
      a = addScaled(a, dir, T / m);
    }
""", """export function pointMassAcceleration(thrustAccel: number, dir: Vec3 | ((t: number, r: Vec3, v: Vec3) => Vec3), mass0: number, mdot: number, t0: number, area: number, useJ2: boolean, cd0?: number,
  densityFactor?: number, thrustAt?: (alt: number, p: number) => number) {
  return (t: number, r: Vec3, v: Vec3): Vec3 => {
    const rm = norm(r);
    const alt = rm - R_EARTH;
    let a = useJ2 ? gravityJ2(r) : gravity(r);
    const m = Math.max(1, mass0 - mdot * (t - t0));
    if (thrustAccel > 0) {
      // SCRATCH probe: thrust with the stage's own ambient pressure, direction at the stage
      const T = thrustAt ? thrustAt(alt, alt < 1000e3 ? atmosphere(alt).p : 0) : thrustAccel * mass0; // thrust force
      const d = typeof dir === 'function' ? dir(t, r, v) : dir;
      a = addScaled(a, d, T / m);
    }
""")

# P0 import for simulation.ts
sub(SIM, "import { rk4Step } from './integrator';\n", "import { rk4Step } from './integrator';\nimport { P0 } from './constants';\n")

# ---------------------------------------------------------------- D: the guidance's direction at each stage
# Capture the guidance inputs and the start direction; build __dirAt after the slew update.
sub(SIM, """    if (s.status === 'ascent') {
      const cmd = this.guidance.update({
        requireDownrangeKick: !!this.rigidRuntime,""", """    let __gin: Parameters<AscentGuidance['update']>[0] | null = null;
    const __dir0 = s.dir;
    if (s.status === 'ascent') {
      const cmd = this.guidance.update(__gin = {
        requireDownrangeKick: !!this.rigidRuntime,""")
sub(SIM, """    const slew = slewRate * dt;
    if (!this.rigidRuntime) s.dir = slerpLimited(s.dir, dirCmd, slew);
""", """    const slew = slewRate * dt;
    if (!this.rigidRuntime) s.dir = slerpLimited(s.dir, dirCmd, slew);
    let __dirAt: ((t: number, r: Vec3, v: Vec3) => Vec3) | undefined;
    if (__probe.extrap && !__probe.dir && !this.rigidRuntime && (s.status === 'ascent' || s.status === 'burn' || s.status === 'descent')) {
      const prev = this.__dirPrev, t0 = s.t, d1 = s.dir;
      if (prev && t0 - prev[0] > 1e-9 && t0 - prev[0] < 1) {
        const [tp, dp] = prev, h = t0 - tp;
        const rate = { x: (d1.x - dp.x) / h, y: (d1.y - dp.y) / h, z: (d1.z - dp.z) / h };
        // centred on the step: the held direction is the command at the step start, so extrapolate from there
        __dirAt = (t: number) => normalize({ x: d1.x + rate.x * (t - t0), y: d1.y + rate.y * (t - t0), z: d1.z + rate.z * (t - t0) });
      }
      this.__dirPrev = [t0, d1];
    }
    if (__probe.dir && !this.rigidRuntime && __gin && s.status === 'ascent' && !this.ascent.overrun && !this.explicitGuidance) {
      const gin = __gin, g = this.guidance as unknown as Record<string, unknown>, t0 = s.t, rate = slewRate, dirStart = __dir0, cmd0 = dirCmd;
      const thrStart = this.vehicle.thrust(s.t, atm.p, throttleCmd, dt);
      const siteAlt = this.site.altitude, m0 = mass, mdot0 = thrStart.mdot;
      __dirAt = (t: number, r: Vec3, v: Vec3): Vec3 => {
        let c = cmd0;
        if (t > t0) {
          const saved = { phase: g.phase, kickStart: g.kickStart, kickEnd: g.kickEnd, lastPitch: g.lastPitch };
          const alt = norm(r) - R_EARTH, at = atmosphere(alt);
          const rho = this.densityFactor === undefined ? at.rho : at.rho * this.densityFactor;
          const vA = sub(v, cross(v3(0, 0, OMEGA_EARTH), r)), va = norm(vA);
          const el = elementsFromState(r, v), m = Math.max(1, m0 - mdot0 * (t - t0));
          let extra: Partial<typeof gin> = { thrustAccelFull: gin.thrustAccelFull * m0 / m, thrustAccel: gin.thrustAccel * m0 / m };
          const undo: (() => void)[] = [];
          if (__probe.inputs && active) {
            // advance each burning tank to the stage time, read the vehicle, then put the tanks back
            const e = active.spec.engine, tau = t - t0;
            const coreFlow = engineMassFlow(e) * VehicleModel.enginesRunning(active) * thrStart.coreLevel;
            const p0 = active.propellant; active.propellant = p0 - coreFlow * tau; undo.push(() => { active.propellant = p0; });
            active.boosters.forEach((b, i) => {
              const f = engineMassFlow(b.spec.engine) * b.spec.engine.count * (thrStart.boosterLevels[i] ?? 0);
              if (f > 0) { const b0 = b.propellant; b.propellant = b0 - f * tau; undo.push(() => { b.propellant = b0; }); }
            });
            const hot = this.vehicle.hotStage();
            if (hot && thrStart.hotLevel) {
              const f = engineMassFlow(hot.spec.engine) * VehicleModel.enginesRunning(hot) * Math.min(1, thrStart.hotLevel);
              const h0 = hot.propellant; hot.propellant = h0 - f * tau; undo.push(() => { hot.propellant = h0; });
            }
            const mt = this.vehicle.totalMass(), full = this.vehicle.thrust(t, at.p, 1);
            extra = {
              thrustAccelFull: full.thrustFullVac / mt, thrustAccel: Math.min(full.thrust, maxAccel > 0 ? maxAccel * mt : Infinity) / mt,
              stageBurnTimeLeft: this.vehicle.stageBurnTimeLeft(), stageDvLeft: this.vehicle.stageDvLeft(),
              nextStageAccel: this.vehicle.nextStageAccel(this.plan.weakFinalStage), kickStageAccel: this.vehicle.nextStageAccel(false),
            };
          }
          c = this.guidance.update({ ...gin, ...extra, t, r, v, vAir: vA, altitudeAGL: alt - siteAlt, altitude: alt, q: 0.5 * rho * va * va,
            apoapsisAlt: el.e < 1 ? el.apoapsisAlt : Infinity }).dir;
          for (const u of undo) u();
          Object.assign(g, saved);
        }
        return slerpLimited(dirStart, c, rate * (t - t0));
      };
    }
""")

# ---------------------------------------------------------------- vehicle: the next change known in advance (L)
sub(VEH, """  /** The stage's core was shut down (or ran dry) and is still tailing off at `t`. */
  coreTailingOff(st: StageState, t: number): boolean {""", """  /** SCRATCH probe (L): the next change of thrust or mass the flight knows in advance, s after liftoff. */
  __nextKnown(t: number): number {
    const st = this.active;
    let next = Infinity;
    const at = (x: number) => { if (x > t + 1e-9 && x < next) next = x; };
    if (!st) return next;
    const burning = st.ignited && !st.cutoff && !st.burnedOut;
    if (burning) {
      const since = t - st.ignitionTime;
      for (const e of (st.spec.engineEvents ?? []).slice(st.engineEventsDone ?? 0)) at(st.ignitionTime + e.t);
      for (const j of (st.spec.jettisons ?? []).slice(st.jettisonsDone ?? 0)) at(st.ignitionTime + j.t);
      at(st.startTime + engineStartupS(st.spec.engine));
      if (st.spec.throttleWithBoosters !== undefined && since <= 20) at(st.ignitionTime + 20);
      // a planned thrust step or commanded cut-off on the command clock (`nextPlannedChange`), and its ramp's end
      at(this.nextPlannedChange(t));
    } else if (this.coreTailingOff(st, t)) at(st.cutoffTime + TAILOFF_SPAN * engineTailoffS(st.spec.engine));
    for (const b of st.boosters) {
      if (!b.attached || !b.ignited) continue;
      if (!b.burnedOut) {
        at(b.startTime + engineStartupS(b.spec.engine));
        for (const step of b.spec.thrustSteps ?? []) if (step.level > 0) at(t + (step.t + THRUST_STEP_RAMP_S - b.commandClock));
      } else if (this.boosterTailingOff(b, t)) at(b.burnoutTime + TAILOFF_SPAN * engineTailoffS(b.spec.engine));
    }
    const hot = this.hotStage();
    if (hot) {
      if (!hot.cutoff && !hot.burnedOut) at(hot.startTime + engineStartupS(hot.spec.engine));
      else if (this.coreTailingOff(hot, t)) at(hot.cutoffTime + TAILOFF_SPAN * engineTailoffS(hot.spec.engine));
    }
    return next;
  }

  /** The stage's core was shut down (or ran dry) and is still tailing off at `t`. */
  coreTailingOff(st: StageState, t: number): boolean {""")

sub(SIM, """    } else if (useKepler) {
      next = propagateKepler(s.r, s.v, dt);
    } else if (s.status === 'descent') {""", """    } else if (useKepler) {
      next = propagateKepler(s.r, s.v, dt);
    } else if (s.status === 'descent') {""")
sub(SIM, """      next = rk4Step(s.t, { r: s.r, v: s.v }, dt, pointMassAcceleration(thrustAccel, __dirAt ?? s.dir, mass, thr.mdot, s.t, area, false, undefined, this.densityFactor, thrustAt));
""", """      next = rk4Step(s.t, { r: s.r, v: s.v }, dt, pointMassAcceleration(thrustAccel, __dirAt ?? s.dir, mass, thr.mdot, s.t, area, false, undefined, this.densityFactor, thrustAt));
      // D: the direction the next step starts from is the one at this step's end, from the end state
      if (__dirAt) s.dir = __dirAt(s.t + dt, next.r, next.v);
""")
# diagnostics B and A
sub(SIM, "    const maxAccel = this.cfg.guidance.maxAccel > 0 ? this.cfg.guidance.maxAccel : this.vehicleSpec.maxAccel;\n",
    "    const maxAccel = __probe.noaccel ? 0 : this.cfg.guidance.maxAccel > 0 ? this.cfg.guidance.maxAccel : this.vehicleSpec.maxAccel;\n")
sub(SIM, "        maxQThrottle: this.vehicleSpec.maxQThrottle, maxAccel, maxQPlacard: this.ascent.maxQAscent,\n",
    "        maxQThrottle: __probe.nobucket ? undefined : this.vehicleSpec.maxQThrottle, maxAccel, maxQPlacard: this.ascent.maxQAscent,\n")

sub(SIM, "    this.staging.checkFairing(alt, q, atm.rho, vAirMag);\n", """    if (__probe.fairing) {
      const alt1 = norm(s.r) - R_EARTH, at1 = atmosphere(Math.max(0, alt1));
      const rho1 = this.densityFactor === undefined ? at1.rho : at1.rho * this.densityFactor;
      const va1 = norm(sub(s.v, cross(omega, s.r)));
      this.staging.checkFairing(alt1, 0.5 * rho1 * va1 * va1, rho1, va1);
    } else this.staging.checkFairing(alt, q, atm.rho, vAirMag);
""")
sub(SIM, "import { RIGID_ASCENT_COMMAND_RATE, RIGID_STEERING_FREEZE_S, TELEMETRY_CAP, TRANSIENT_DT } from './sim/constants';\n",
    "import { RIGID_ASCENT_COMMAND_RATE, RIGID_STEERING_FREEZE_S, TELEMETRY_CAP, TRANSIENT_DT, FAIRING_HEAT_FLUX_LIMIT, FAIRING_Q_LIMIT, FAIRING_ALTITUDE_FLOOR } from './sim/constants';\n")

sub(SIM, "    if (this.rigidRuntime) { s.r = next.r; s.v = next.v; s.t += dt; }\n",
    "    if (this.rigidRuntime || __probe.stage) { s.r = next.r; s.v = next.v; s.t += dt; }\n")
sub(SIM, "    if (!this.rigidRuntime) { s.r = next.r; s.v = next.v; s.t += dt; }\n",
    "    if (!this.rigidRuntime && !__probe.stage) { s.r = next.r; s.v = next.v; s.t += dt; }\n")

sub(FORCES, "    if (alt < 1000e3) {\n      const atm = atmosphere(alt);", "    if (alt < 1000e3 && !__noDrag.on) {\n      const atm = atmosphere(alt);")
sub(FORCES, "/** Point-mass force model shared by powered flight, orbit and debris. */\n", "/** Point-mass force model shared by powered flight, orbit and debris. */\n/** SCRATCH probe diagnostic: no drag (N). */\nexport const __noDrag = { on: false };\n")

sub(VEH, """  private solidProfileFor(st: StageState): number {
    const usable""", """  private solidProfileFor(st: StageState): number {
    if (__flatSolid.on) return 1;
    const usable""")
sub(VEH, """  private solidProfileForBooster(b: BoosterState): number {
    const usable""", """  private solidProfileForBooster(b: BoosterState): number {
    if (__flatSolid.on) return 1;
    const usable""")
sub(VEH, "export const LIQUID_STARTUP_S = 1.0;\n", "/** SCRATCH probe diagnostic: solid motors at their mean thrust, no regressive profile (R). */\nexport const __flatSolid = { on: false };\nexport const LIQUID_STARTUP_S = 1.0;\n")

sub(SIM, """      next = rk4Step(s.t, { r: s.r, v: s.v }, dt, pointMassAcceleration(thrustAccel, __dirAt ?? s.dir, mass, thr.mdot, s.t, area, false, undefined, this.densityFactor, thrustAt));
      // D: the direction""", """      const __acc = pointMassAcceleration(thrustAccel, __dirAt ?? s.dir, mass, thr.mdot, s.t, area, false, undefined, this.densityFactor, thrustAt);
      if (__probe.sub > 1) {
        // C: k RK4 sub-steps over the same step, every decision and held control as today
        let x = { r: s.r, v: s.v };
        const h = dt / __probe.sub;
        for (let i = 0; i < __probe.sub; i++) x = rk4Step(s.t + i * h, x, h, __acc);
        next = x;
      } else next = rk4Step(s.t, { r: s.r, v: s.v }, dt, __acc);
      // D: the direction""")

sub(SIM, "    if (s.t >= 0) {\n      // Local gravity at the pad", "    if (s.t >= (__probe.hold ? -1e-9 : 0)) {\n      // Local gravity at the pad")

print('applied')

# ================================================================ pre-check C additions (2026-12-06)
# J: a density step at 86 km in the point-mass force (stand-in for group (d)'s table/NRLMSISE-00 seam), at each RK4 stage.
# W: the event clamps' threshold 1e-4 s lowered to 1e-10 s (pending actions and nextPlannedChange).
# Z: the break "the sub-steps' forces held at the step start": with sub > 1, every sub-step uses the acceleration
#    evaluated once at the step start.
# K: F's landing on the placard's crossings kept, the rule judged on step-start values (F's deliberate break).
# __landOff.s: letters naming kinds of L's landings turned off (d depletion split, u start-up ends, t tail-off ends,
#    w throttle-with-boosters, p planned changes, r thrust-step ramp ends, e engine events, j jettisons, f timed fairing).
# __probe.fair: a hook at the checkFairing call with the start values today passes and the end values F passes.
sub(FORCES, "/** SCRATCH probe diagnostic: no drag (N). */\nexport const __noDrag = { on: false };\n",
    "/** SCRATCH probe diagnostic: no drag (N). */\nexport const __noDrag = { on: false };\n"
    "/** SCRATCH probe (J): the density above 86 km scaled by 6.564/6.958 in the point-mass force. */\nexport const __jump = { on: false, alt: 86e3, factor: 6.564 / 6.958 };\n")
sub(FORCES, "        const rho = densityFactor === undefined ? atm.rho : atm.rho * densityFactor;\n        const D = 0.5 * rho * vAirMag * vAirMag * cd * area;\n",
    "        const rho = (densityFactor === undefined ? atm.rho : atm.rho * densityFactor) * (__jump.on && alt > __jump.alt ? __jump.factor : 1);\n        const D = 0.5 * rho * vAirMag * vAirMag * cd * area;\n")

sub(SIM, "  log: null | ((r: Record<string, unknown>) => void);\n  evts: null | ((r: Record<string, unknown>) => void);\n} = {",
    "  log: null | ((r: Record<string, unknown>) => void);\n  evts: null | ((r: Record<string, unknown>) => void);\n"
    "  /** pre-check C */\n  thresh: number; held: boolean; fairStart: boolean; fair: null | ((r: Record<string, unknown>) => void);\n} = { thresh: 1e-4, held: false, fairStart: false, fair: null,")
sub(SIM, """    if (this.pending.length > 0) {
      const gap = this.pending[0].t - s.t;
      if (gap > 1e-4 && gap < dt) dt = gap;
    }""", """    if (this.pending.length > 0) {
      const gap = this.pending[0].t - s.t;
      if (gap > __probe.thresh && gap < dt) dt = gap;
    }""")
sub(SIM, """      const gap = this.vehicle.nextPlannedChange(s.t) - s.t;
      if (gap > 1e-4 && gap < dt) dt = gap;""", """      const gap = this.vehicle.nextPlannedChange(s.t) - s.t;
      if (gap > __probe.thresh && gap < dt) dt = gap;""")
sub(SIM, "        for (let i = 0; i < __probe.sub; i++) x = rk4Step(s.t + i * h, x, h, __acc);\n",
    "        const __a0 = __probe.held ? __acc(s.t, s.r, s.v) : null;\n"
    "        for (let i = 0; i < __probe.sub; i++) x = rk4Step(s.t + i * h, x, h, __a0 ? () => __a0 : __acc);\n")
sub(SIM, """    if (__probe.fairing) {
      const alt1 = norm(s.r) - R_EARTH, at1 = atmosphere(Math.max(0, alt1));
      const rho1 = this.densityFactor === undefined ? at1.rho : at1.rho * this.densityFactor;
      const va1 = norm(sub(s.v, cross(omega, s.r)));
      this.staging.checkFairing(alt1, 0.5 * rho1 * va1 * va1, rho1, va1);
    } else this.staging.checkFairing(alt, q, atm.rho, vAirMag);
""", """    {
      const alt1 = norm(s.r) - R_EARTH, at1 = atmosphere(Math.max(0, alt1));
      const rho1 = this.densityFactor === undefined ? at1.rho : at1.rho * this.densityFactor;
      const va1 = norm(sub(s.v, cross(omega, s.r)));
      const __att = this.vehicle.fairingAttached;
      if (__probe.fairing && !__probe.fairStart) this.staging.checkFairing(alt1, 0.5 * rho1 * va1 * va1, rho1, va1);
      else this.staging.checkFairing(alt, q, atm.rho, vAirMag);
      if (__probe.fair && __att) __probe.fair({ t: s.t, start: [alt, q, atm.rho, vAirMag], end: [alt1, 0.5 * rho1 * va1 * va1, rho1, va1], released: !this.vehicle.fairingAttached });
    }
""")
# L's kinds, each switchable off
sub(SIM, "    if ((this.rigidRuntime || __probe.land) && active && thr.burning) {\n",
    "    if ((this.rigidRuntime || (__probe.land && !__landOff.s.includes('d'))) && active && thr.burning) {\n")
sub(SIM, "    if (__probe.land && this.vehicle.fairingAttached && this.vehicleSpec.fairing && s.status !== 'prelaunch') {\n",
    "    if (__probe.land && !__landOff.s.includes('f') && this.vehicle.fairingAttached && this.vehicleSpec.fairing && s.status !== 'prelaunch') {\n")
sub(SIM, "import { P0 } from './constants';\n", "import { P0 } from './constants';\nimport { __landOff } from './vehicle';\n")
sub(VEH, "export const __flatSolid = { on: false };\n",
    "export const __flatSolid = { on: false };\n/** SCRATCH pre-check C: kinds of L's landings turned off. */\nexport const __landOff = { s: '' };\n")
sub(VEH, """      for (const e of (st.spec.engineEvents ?? []).slice(st.engineEventsDone ?? 0)) at(st.ignitionTime + e.t);
      for (const j of (st.spec.jettisons ?? []).slice(st.jettisonsDone ?? 0)) at(st.ignitionTime + j.t);
      at(st.startTime + engineStartupS(st.spec.engine));
      if (st.spec.throttleWithBoosters !== undefined && since <= 20) at(st.ignitionTime + 20);
      // a planned thrust step or commanded cut-off on the command clock (`nextPlannedChange`), and its ramp's end
      at(this.nextPlannedChange(t));
    } else if (this.coreTailingOff(st, t)) at(st.cutoffTime + TAILOFF_SPAN * engineTailoffS(st.spec.engine));
    for (const b of st.boosters) {
      if (!b.attached || !b.ignited) continue;
      if (!b.burnedOut) {
        at(b.startTime + engineStartupS(b.spec.engine));
        for (const step of b.spec.thrustSteps ?? []) if (step.level > 0) at(t + (step.t + THRUST_STEP_RAMP_S - b.commandClock));
      } else if (this.boosterTailingOff(b, t)) at(b.burnoutTime + TAILOFF_SPAN * engineTailoffS(b.spec.engine));
    }
    const hot = this.hotStage();
    if (hot) {
      if (!hot.cutoff && !hot.burnedOut) at(hot.startTime + engineStartupS(hot.spec.engine));
      else if (this.coreTailingOff(hot, t)) at(hot.cutoffTime + TAILOFF_SPAN * engineTailoffS(hot.spec.engine));
    }""", """      const off = __landOff.s;
      if (!off.includes('e')) for (const e of (st.spec.engineEvents ?? []).slice(st.engineEventsDone ?? 0)) at(st.ignitionTime + e.t);
      if (!off.includes('j')) for (const j of (st.spec.jettisons ?? []).slice(st.jettisonsDone ?? 0)) at(st.ignitionTime + j.t);
      if (!off.includes('u')) at(st.startTime + engineStartupS(st.spec.engine));
      if (!off.includes('w') && st.spec.throttleWithBoosters !== undefined && since <= 20) at(st.ignitionTime + 20);
      // a planned thrust step or commanded cut-off on the command clock (`nextPlannedChange`), and its ramp's end
      if (!off.includes('p')) at(this.nextPlannedChange(t));
    } else if (!__landOff.s.includes('t') && this.coreTailingOff(st, t)) at(st.cutoffTime + TAILOFF_SPAN * engineTailoffS(st.spec.engine));
    const off = __landOff.s;
    for (const b of st.boosters) {
      if (!b.attached || !b.ignited) continue;
      if (!b.burnedOut) {
        if (!off.includes('u')) at(b.startTime + engineStartupS(b.spec.engine));
        if (!off.includes('r')) for (const step of b.spec.thrustSteps ?? []) if (step.level > 0) at(t + (step.t + THRUST_STEP_RAMP_S - b.commandClock));
      } else if (!off.includes('t') && this.boosterTailingOff(b, t)) at(b.burnoutTime + TAILOFF_SPAN * engineTailoffS(b.spec.engine));
    }
    const hot = this.hotStage();
    if (hot) {
      if (!hot.cutoff && !hot.burnedOut) { if (!off.includes('u')) at(hot.startTime + engineStartupS(hot.spec.engine)); }
      else if (!off.includes('t') && this.coreTailingOff(hot, t)) at(hot.cutoffTime + TAILOFF_SPAN * engineTailoffS(hot.spec.engine));
    }""")
print('applied pre-check C additions')

# ---------------------------------------------------------------- pre-check C, second round (2026-12-06)
# U: the depletion sensor trips within flow x 1e-6 s of the reserve (the same slack as the split's `left > flow * 1e-6`),
#    so a step the split ends on the boundary trips it whatever the rounding of `propellant - flow * dt`.
# V: the strap-on throttle step (`throttleWithBoosters`) applies from 20 s after ignition with a nanosecond of slack
#    (`>= 20 - 1e-9` instead of `> 20`), in thrust() and consume() alike.
# M: F's judgement on the end state without F's landing on the crossings (F's landing turned off).
sub(VEH, "export const __landOff = { s: '' };\n",
    "export const __landOff = { s: '' };\n/** SCRATCH pre-check C: U (sensor slack) and V (throttle-with-boosters from 20 s). */\nexport const __pc = { sensor: false, twb: false };\n")
sub(VEH, "        if (tSince > 20) thr = Math.min(thr, st.spec.throttleWithBoosters);\n",
    "        if (__pc.twb ? tSince >= 20 - 1e-9 : tSince > 20) thr = Math.min(thr, st.spec.throttleWithBoosters);\n")
sub(VEH, "      if (boostersBurning && st.spec.throttleWithBoosters !== undefined && t - st.ignitionTime > 20) {\n",
    "      if (boostersBurning && st.spec.throttleWithBoosters !== undefined && (__pc.twb ? t - st.ignitionTime >= 20 - 1e-9 : t - st.ignitionTime > 20)) {\n")
sub(VEH, "      } else if (this.usablePropellant(st) <= VehicleModel.tailoffReserve(e, flow)) {\n",
    "      } else if (this.usablePropellant(st) <= VehicleModel.tailoffReserve(e, flow) + (__pc.sensor ? flow * 1e-6 : 0)) {\n")
sub(VEH, "        } else if (this.usableBoosterPropellant(b) <= VehicleModel.tailoffReserve(be, flow)) {\n",
    "        } else if (this.usableBoosterPropellant(b) <= VehicleModel.tailoffReserve(be, flow) + (__pc.sensor ? flow * 1e-6 : 0)) {\n")
sub(VEH, "        if (this.usablePropellant(hot) <= VehicleModel.tailoffReserve(he, flow)) {\n",
    "        if (this.usablePropellant(hot) <= VehicleModel.tailoffReserve(he, flow) + (__pc.sensor ? flow * 1e-6 : 0)) {\n")
sub(SIM, "    if (__probe.fairing && this.vehicle.fairingAttached && this.vehicleSpec.fairing && s.liftoff && this.__fairPrev && s.status !== 'prelaunch') {\n",
    "    if (__probe.fairing && !__probe.fairNoLand && this.vehicle.fairingAttached && this.vehicleSpec.fairing && s.liftoff && this.__fairPrev && s.status !== 'prelaunch') {\n")
sub(SIM, "  thresh: number; held: boolean; fairStart: boolean; fair: null | ((r: Record<string, unknown>) => void);\n} = { thresh: 1e-4,",
    "  thresh: number; held: boolean; fairStart: boolean; fairNoLand: boolean; fair: null | ((r: Record<string, unknown>) => void);\n} = { fairNoLand: false, thresh: 1e-4,")
print('applied pre-check C second round')

# ---------------------------------------------------------------- pre-check C, third round (2026-12-06)
# O<n>: the ascent's step grid shifted against the flight: the first ascent step is cut to n x 0.0125 s, so every later
#   step boundary falls n x 0.0125 s earlier in the flight than today's (a stand-in for any change that moves the flight
#   against its 0.1 s grid, as H does by 0.1 s).
sub(SIM, "    // L: every change the flight knows in advance ends a step exactly\n",
    "    if (__probe.offset > 0 && s.status === 'ascent' && !this.__offDone) { this.__offDone = true; dt = Math.min(dt, __probe.offset); }\n"
    "    // L: every change the flight knows in advance ends a step exactly\n")
sub(SIM, "  __qPrev: [number, number] | null = null;\n", "  __qPrev: [number, number] | null = null;\n  __offDone = false;\n")
sub(SIM, "} = { fairNoLand: false, thresh: 1e-4,", "  offset: number;\n} = { offset: 0, fairNoLand: false, thresh: 1e-4,")
print('applied pre-check C third round')
