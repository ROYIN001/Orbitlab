/**
 * The numbers a lesson can grade (roadmap E03), each read from the recorded
 * flight: the simulation's state, its telemetry and its event log. DOM-free,
 * so a test can grade a headless flight exactly as the page grades the one on
 * screen.
 *
 * A number the flight goes on changing after it has ended for grading is read
 * at that end, never at the head (T03 review, 2026-10-01): a live page grades
 * at the first frame that shows the end, and under time warp that frame comes
 * minutes later. The orbit's numbers are read from the state the end event
 * left the flight in (`SimEvent.state`), the Δv left and the navigation's
 * error from the telemetry up to the end, the orbital burns from the events
 * up to it.
 */
import { flightMath as Math } from '../astro/base/flight-math';
import { MU_EARTH, RAD } from '../physics/constants';
import { elementsFromState, wrapPi, type OrbitalElements } from '../physics/orbital';
import { norm, type Vec3 } from '../physics/vec3';
import type { EventState } from '../physics/simulation';
import { physicalApsides } from '../physics/rigid/orbit-prediction';
import { missionSatellite } from '../data/satellites';
import type { Lesson, LessonFlight, MeasureId } from './types';
import { unitText } from './text';
import { linearModelAt } from '../physics/rigid/linear';
import { pulseMetrics, type AttitudeTestRecord } from '../physics/rigid/attitude-test';

export interface MeasureDef {
  /** the unit it is given in (a symbol, the same in every language) */
  unit: string;
  /**
   * `history`: a peak over the whole flight, so a bound on it can be broken
   * before the flight ends; `final`: read when the flight has ended.
   */
  over: 'history' | 'final';
  /** decimals to show */
  digits: number;
  /**
   * `at`: the mission time the flight ended for grading; `end`: the state its
   * end event left it in (src/lessons/grader.ts `gradingEndEvent`). A value
   * that goes on changing after the end — the orbit, which J₂ and the next
   * burn move on; the Δv left, once the payload separates and the
   * spacecraft's own is shown — is read there, so a flight graded long after
   * its insertion grades the same as one graded at it. Without them (a panel,
   * a test reading the flight as it stands, a flight recorded before events
   * carried a state) it is read at the head.
   */
  read(flight: LessonFlight, at?: number, end?: EventState): number | null;
}

const finite = (v: number): number | null => (Number.isFinite(v) ? v : null);

/**
 * The orbit the flight is in: at its grading end when `end` is given (the
 * state its end event left it in), else at its head. Every flight coasts in
 * the flight's field — six-DOF, and since plan S20-WL's group (c) the point
 * mass (the parked re-baseline's 89d57ff) — so its apsides are the lowest and
 * highest altitude of the next revolution in that field, from the state's own
 * flight time, rather than the osculating ellipse of one instant (as the
 * mission's verdict and the fleet acceptance read them, M-LAUNCH-031).
 */
export function flightElements(flight: LessonFlight, end?: EventState): OrbitalElements {
  const { r, v } = orbitState(flight, end);
  const el = end ? elementsFromState(r, v) : flight.state.elements;
  if (!(el.e < 1) || el.periapsisAlt < 120e3) return el;
  try {
    const apsides = physicalApsides(flight.earth, { r, v }, end ? end.t : flight.state.t, { forecast: true });
    return apsides ? { ...el, ...apsides } : el;
  } catch {
    return el;
  }
}

/** The position and velocity the orbit is read from: the grading end's, else the head's. */
function orbitState(flight: LessonFlight, end?: EventState): { r: Vec3; v: Vec3 } {
  return end ? { r: end.r, v: end.v } : { r: flight.state.r, v: flight.state.v };
}

/** The events up to the grading end `at` (all of them without one). */
const eventsTo = (flight: LessonFlight, at?: number) => (at === undefined ? flight.events : flight.events.filter((e) => e.t <= at + 1e-6));

function peak(flight: LessonFlight, field: 'q' | 'gLoad'): number {
  let max = 0;
  for (const s of flight.telemetry) if (s.t >= 0 && s[field] > max) max = s[field];
  return max;
}

function firstEvent(flight: LessonFlight, keys: readonly string[]): number | null {
  let t: number | null = null;
  for (const e of flight.events) if (keys.includes(e.key) && (t === null || e.t < t)) t = e.t;
  return t;
}

/** The pitch plane's margins from the autopilot's linear model at max-Q (six-DOF only). */
function pitchMarginsAtMaxQ(flight: LessonFlight) {
  if (flight.cfg.dynamics?.model !== 'sixDof' || !(flight.state.maxQ.value > 0)) return null;
  return linearModelAt(flight.telemetry, flight.state.maxQ.t)?.margins.z ?? null;
}

/**
 * Which pitch step `step.overshoot` grades (audit 2026-09-27 A12): one begun
 * after the flight's max-Q and at most `afterMaxQS` later, with its offset
 * held at least `minHoldS`. A step anywhere before the end of the flight used
 * to count, so a test flown in thin air long after max-Q, or in the first
 * seconds, graded as well as the one the lesson asks for.
 */
export const GRADED_STEP = { afterMaxQS: 30, minHoldS: 5 } as const;

/** The last finished pitch step test up to `at` that began in the window after max-Q (`GRADED_STEP`). */
export function gradedPitchStep(flight: LessonFlight, at?: number): AttitudeTestRecord | null {
  const q = flight.state.maxQ;
  if (!(q.value > 0)) return null;
  for (let i = flight.telemetry.length - 1; i >= 0; i--) {
    const s = flight.telemetry[i];
    if (at !== undefined && s.t > at + 1e-6) continue;
    const test = s.rigid?.attitudeTest;
    if (!test?.done || test.aborted || test.spec.axis !== 'z' || test.spec.kind !== 'step') continue;
    const inWindow = test.startS >= q.t - 1e-6 && test.startS <= q.t + GRADED_STEP.afterMaxQS + 1e-6;
    if (inWindow && test.spec.holdS >= GRADED_STEP.minHoldS - 1e-9) return test;
  }
  return null;
}

export const MEASURES: Readonly<Record<MeasureId, MeasureDef>> = {
  // the orbit at the grading end (`end`), whenever the flight is graded (T03 review)
  'orbit.perigee': { unit: 'km', over: 'final', digits: 1, read: (f, _at, end) => finite(flightElements(f, end).periapsisAlt / 1e3) },
  // P08: how far a dispersed run's perigee is from the target's (below it negative)
  'orbit.perigeeMiss': { unit: 'km', over: 'final', digits: 1, read: (f, _at, end) => finite((flightElements(f, end).periapsisAlt - f.plan.target.perigee) / 1e3) },
  'orbit.apogee': { unit: 'km', over: 'final', digits: 1, read: (f, _at, end) => finite(flightElements(f, end).apoapsisAlt / 1e3) },
  'orbit.inclination': { unit: '°', over: 'final', digits: 2, read: (f, _at, end) => finite(flightElements(f, end).i * RAD) },
  'orbit.raanError': {
    unit: '°', over: 'final', digits: 2,
    read: (f, _at, end) => {
      const target = f.plan.target.raan;
      return target === null ? null : finite(Math.abs(wrapPi(flightElements(f, end).raan - target)) * RAD);
    },
  },
  'orbit.period': {
    unit: 'min', over: 'final', digits: 1,
    read: (f, _at, end) => {
      const a = flightElements(f, end).a;
      return a > 0 ? finite((2 * Math.PI * Math.sqrt(Math.pow(a, 3) / MU_EARTH)) / 60) : null;
    },
  },
  'orbit.speed': { unit: 'km/s', over: 'final', digits: 2, read: (f, _at, end) => finite(norm(orbitState(f, end).v) / 1e3) },
  'orbit.eccentricity': { unit: '', over: 'final', digits: 4, read: (f, _at, end) => finite(flightElements(f, end).e) },
  'orbit.semiMajorAxis': { unit: 'km', over: 'final', digits: 0, read: (f, _at, end) => finite(flightElements(f, end).a / 1e3) },
  'maxQ': { unit: 'kPa', over: 'history', digits: 1, read: (f) => Math.max(f.state.maxQ.value, peak(f, 'q')) / 1e3 },
  'maxQTime': { unit: 's', over: 'final', digits: 0, read: (f) => (f.state.maxQ.value > 0 ? f.state.maxQ.t : null) },
  'maxG': { unit: 'g', over: 'history', digits: 2, read: (f) => peak(f, 'gLoad') },
  'dvLeft': {
    unit: 'm/s', over: 'final', digits: 0,
    read: (f, at) => {
      let last = null as (typeof f.telemetry)[number] | null;
      for (const s of f.telemetry) if (at === undefined || s.t <= at + 1e-6) last = s;
      return last ? finite(last.dvRemaining) : null;
    },
  },
  'payload': {
    unit: 'kg', over: 'final', digits: 0,
    read: (f) => f.cfg.payloadMassOverride ?? missionSatellite(f.cfg).mass,
  },
  'insertionTime': { unit: 's', over: 'final', digits: 0, read: (f) => firstEvent(f, ['evt.seco', 'evt.parkingOrbit', 'evt.targetOrbit']) },
  'loss.gravity': { unit: 'm/s', over: 'final', digits: 0, read: (f) => finite(f.state.losses.gravity) },
  'loss.drag': { unit: 'm/s', over: 'final', digits: 0, read: (f) => finite(f.state.losses.drag) },
  'loss.steering': { unit: 'm/s', over: 'final', digits: 0, read: (f) => finite(f.state.losses.steering) },
  'burnDv': {
    // the orbital burns the sequencer planned after the ascent, as it announced them, up to the grading end
    unit: 'm/s', over: 'final', digits: 0,
    read: (f, at) => {
      let sum = 0, any = false;
      for (const e of eventsTo(f, at)) {
        if (e.key !== 'evt.burnComplete') continue;
        const scheduled = [...f.events].reverse().find((s) => s.key === 'evt.burnScheduled' && s.t <= e.t && s.params?.kind === e.params?.kind);
        const dv = Number(scheduled?.params?.dv);
        if (Number.isFinite(dv)) { sum += dv; any = true; }
      }
      return any ? sum : null;
    },
  },
  'abort.time': { unit: 's', over: 'final', digits: 1, read: (f) => firstEvent(f, ['evt.abort']) },
  'abort.maxG': {
    // the escape keeps its own peak; a frame-backed view may not carry it, and the telemetry does
    unit: 'g', over: 'final', digits: 1,
    read: (f) => {
      if (f.state.abort?.maxG) return f.state.abort.maxG;
      const t0 = firstEvent(f, ['evt.abort']);
      if (t0 === null) return null;
      let max = 0;
      for (const s of f.telemetry) if (s.t >= t0 && s.gLoad > max) max = s.gLoad;
      return max;
    },
  },
  'nav.positionError': {
    // the navigation's position error (true minus estimate), its peak over the flight so far
    unit: 'm', over: 'history', digits: 0,
    read: (f, at) => {
      let max: number | null = null;
      for (const s of f.telemetry) {
        if (at !== undefined && s.t > at + 1e-6) break;
        const e = s.rigid?.navigation?.positionError;
        if (e) max = Math.max(max ?? 0, Math.hypot(e.x, e.y, e.z));
      }
      return max;
    },
  },
  'loop.pmAtMaxQ': { unit: '°', over: 'final', digits: 1, read: (f) => finite(pitchMarginsAtMaxQ(f)?.pmDeg ?? NaN) },
  'loop.gmAtMaxQ': { unit: 'dB', over: 'final', digits: 1, read: (f) => finite(pitchMarginsAtMaxQ(f)?.gmDb ?? NaN) },
  'loop.wcAtMaxQ': { unit: 'rad/s', over: 'final', digits: 2, read: (f) => finite(pitchMarginsAtMaxQ(f)?.wcRadS ?? NaN) },
  'step.overshoot': {
    unit: '%', over: 'final', digits: 1,
    read: (f, at) => {
      const test = gradedPitchStep(f, at);
      return test ? finite(pulseMetrics(test.t, test.response, test.spec).overshootPct) : null;
    },
  },
  'dock.hours': {
    unit: 'h', over: 'final', digits: 2,
    read: (f) => {
      const docked = f.events.find((e) => e.key === 'evt.docked');
      return docked ? docked.t / 3600 : null;
    },
  },
  // C01: the burn that raised the apoapsis on its own (Apollo 11's translunar
  // injection), as the sequencer announced it; a trim planned after it, which
  // `burnDv` would add in, is not counted
  'burnDv.raise': {
    unit: 'm/s', over: 'final', digits: 0,
    read: (f, at) => {
      const done = eventsTo(f, at).find((e) => e.key === 'evt.burnComplete' && e.params?.kind === 'raiseApoapsis');
      if (!done) return null;
      const scheduled = [...f.events].reverse().find((s) => s.key === 'evt.burnScheduled' && s.t <= done.t && s.params?.kind === 'raiseApoapsis');
      const dv = Number(scheduled?.params?.dv);
      return Number.isFinite(dv) ? dv : null;
    },
  },
};

export const MEASURE_IDS = Object.keys(MEASURES) as MeasureId[];

/**
 * The event params that print an answer outright (M-LEARNING-012): "Target
 * orbit achieved … period N min" is the period to the minute, within the
 * tolerance of a lesson asking for it (packs' 11.2, 12.2, 13.1, 13.2). Such a
 * lesson's event lines print "?" for it (src/ui/names.ts `withholdEventParams`).
 */
export function answerEventParams(lesson: Pick<Lesson, 'criteria'>): string[] {
  return lesson.criteria.some((c) => c.kind === 'answer' && c.measure === 'orbit.period') ? ['period'] : [];
}

/** The value a `target: 'mission'` bound stands for: what the mission's own target orbit asks for. */
export function missionTarget(flight: LessonFlight, measure: MeasureId): number | null {
  const t = flight.plan.target;
  switch (measure) {
    case 'orbit.perigee': return t.perigee / 1e3;
    case 'orbit.apogee': return t.apogee / 1e3;
    case 'orbit.inclination': return t.inclination * RAD;
    case 'orbit.raanError': return t.raan === null ? null : 0;
    case 'orbit.semiMajorAxis': return t.a / 1e3;
    default: return null;
  }
}

/** Shown with the measure's own number of decimals, and its unit as the interface language writes it. */
export function formatMeasure(measure: MeasureId, value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const def = MEASURES[measure];
  const text = value.toFixed(def.digits);
  return def.unit ? `${text} ${unitText(def.unit)}` : text;
}
