/**
 * The lesson grader (roadmap E03): a lesson's criteria held to a recorded
 * flight. DOM-free and pure — the page grades the flight at its recording's
 * head (so scrubbing back through a replay never changes a grade) and a test
 * grades a headless flight with the same call.
 *
 * A criterion is `pending` until it can be decided, `passing` while a bound
 * that could still be broken holds, and `pass` or `fail` once decided. A bound
 * on a peak over the flight (q, the load factor) fails the moment it is
 * broken; everything else is decided when the flight ends for grading.
 *
 * And it is decided on the flight as it was at that end, not at the head (T03
 * review, 2026-10-01): the page grades at the first frame that shows the end,
 * which under time warp comes minutes later, and by then a transfer orbit's
 * osculating semi-major axis has moved by tens of kilometres. So the orbit is
 * read from the state the end event left the flight in (`gradingEndEvent`,
 * `SimEvent.state`), and a flight graded late grades as one graded at its end.
 */
import { assessMissionResult } from '../ui/result-content';
import { MU_EARTH, R_EARTH } from '../physics/constants';
import { guidanceForVehicle, withOverrides } from '../physics/defaults';
import { defaultDynamics } from '../physics/rigid/config';
import { missionVehicle, payloadVehicle } from '../data/vehicles';
import { missionSatellite } from '../data/satellites';
import { LESSON_HOOKS } from './hooks';
import { MEASURES, missionTarget } from './measures';
import type { CatalogLesson, Criterion, CriterionGrade, CriterionState, DesignLockKey, Lesson, LessonFlight, LessonGrade, LockKey, MeasureBound, MeasureId } from './types';
import type { EventState, SimEvent } from '../physics/simulation';

/** Answers the student has typed, by criterion id. */
export type LessonAnswers = Readonly<Record<string, number>>;

/**
 * The expected values a student was shown, by criterion id, over all their
 * attempts at a lesson (`LessonProgress.revealed`, until the student clears
 * them). A lesson whose flight is the same every time gives the same number
 * again, so a number once shown passes only with help on the next flight too.
 */
export type RevealedAnswers = Readonly<Record<string, readonly number[]>>;

/** Whether an expected value was shown: a value shown would pass as the answer to it. */
export function wasRevealed(c: { tol?: number; tolPct?: number }, expected: number | null | undefined, shown: readonly number[] | undefined): boolean {
  if (expected === null || expected === undefined || !shown?.length) return false;
  return shown.some((v) => answerMatches(v, expected, c.tol, c.tolPct));
}

/**
 * Thrust acceleration below which a shut-down engine's tail-off is spent, m/s².
 * What is left of an exponential decay from there adds a·τ, a few mm/s.
 */
const TAILOFF_SPENT = 0.01;
/** Longest a tail-off is waited for after the mission's result, s. */
const TAILOFF_WAIT_S = 5;

/**
 * Has the flight ended, for this lesson?
 *
 * The mission's result is announced at cut-off, and the guidance cuts off
 * early for the thrust the engine still gives while it dies away (a
 * 0.25 s tail-off). On a light stack that last second is a large share of
 * the orbit — Sputnik's core put 110 km on its apogee after the cut-off — so
 * the orbit a lesson reads, and the one the student reads off the panel, is
 * the one after the tail-off.
 */
export function flightEnded(lesson: Pick<Lesson, 'endEvent'>, flight: LessonFlight): boolean {
  if (flight.state.status === 'failed') return true;
  if (lesson.endEvent) return flight.events.some((e) => e.key === lesson.endEvent);
  if (assessMissionResult({ ...flight, events: flight.events }) === null) return false;
  // A live flight says itself when the tail-off is over (`Simulation.done`);
  // a recorded one is judged by its thrust.
  const done = (flight as { readonly done?: unknown }).done;
  if (typeof done === 'boolean') return done;
  const end = gradingEnd(lesson, flight);
  const s = flight.state;
  return s.thrust / Math.max(1, s.mass) < TAILOFF_SPENT || (end !== null && s.t >= end + TAILOFF_WAIT_S);
}

/** The events that end a flight for grading, as the result card reads them. */
const COMPLETION_KEYS = ['evt.targetOrbit', 'evt.offTargetOrbit', 'evt.suborbitalTarget', 'evt.suborbitalOffTarget'];

/**
 * The event that ends the flight for grading — the lesson's end event, or the
 * mission's end (the target orbit reached or missed, the suborbital arc
 * judged) — or null while none has come. Its `state` is where the flight was
 * left then, the orbit a lesson grades (src/lessons/measures.ts).
 */
export function gradingEndEvent(lesson: Pick<Lesson, 'endEvent'>, flight: LessonFlight): SimEvent | null {
  let first: SimEvent | null = null;
  const keys = lesson.endEvent ? [lesson.endEvent] : COMPLETION_KEYS;
  for (const e of flight.events) if (keys.includes(e.key) && (first === null || e.t < first.t)) first = e;
  return first;
}

/** The mission time the flight ended for grading, or null while it has not. */
export function gradingEnd(lesson: Pick<Lesson, 'endEvent'>, flight: LessonFlight): number | null {
  const e = gradingEndEvent(lesson, flight);
  if (e) return e.t;
  return flight.state.status === 'failed' ? flight.state.t : null;
}

/**
 * The flight as far as the picture shows it, for grading a live flight. A live
 * point-mass flight is flown up to one step ahead of the instant on screen,
 * `clock` (roadmap T02, src/replay/recorder.ts), and a step can carry it past
 * a lesson's end before the picture and the event log get there: the docking
 * is the end of a 5 s step while the hooks close. The view holds the events up
 * to `clock`, as the event log on screen does; its state and telemetry are the
 * simulation's, at most that one step on. A failure is drawn at once and a
 * six-DOF flight is never ahead, so for either this is the flight itself.
 */
export function shownFlight(flight: LessonFlight, clock: number): LessonFlight {
  const events = flight.events;
  if (!events.some((e) => e.t > clock + 1e-9)) return flight;
  // a live flight says itself when its tail-off is over (`flightEnded`)
  const done = (flight as { readonly done?: unknown }).done;
  const view = {
    cfg: flight.cfg, plan: flight.plan, state: flight.state, telemetry: flight.telemetry, debris: flight.debris, site: flight.site,
    earth: flight.earth, dataRecord: flight.dataRecord,
    events: events.filter((e) => e.t <= clock + 1e-9),
  };
  return typeof done === 'boolean' ? { ...view, done } as LessonFlight : view;
}

/**
 * The grade of a live flight as far as the picture shows it (`shownFlight`):
 * the strip neither ends the flight nor passes an event criterion before the
 * picture and the event log have got there.
 */
export function gradeShown(lesson: Lesson, flight: LessonFlight, clock: number, answers: LessonAnswers = {}): LessonGrade {
  return gradeLesson(lesson, shownFlight(flight, clock), answers);
}

/** Did the flight leave the pad at all? A flight still on the pad is not graded. */
export function flightStarted(flight: LessonFlight): boolean {
  return flight.state.t > 0 || flight.state.status !== 'prelaunch';
}

/**
 * A lesson's verdict from its criteria: any failed, a lock broken → fail;
 * all passed once the flight has ended → pass, or passedWithHelp when an
 * answer passed on a value the student had been shown; else open.
 */
export function verdictOf(criteria: readonly CriterionGrade[], lockBroken: readonly (LockKey | DesignLockKey)[], final: boolean): LessonGrade['verdict'] {
  if (lockBroken.length > 0 || criteria.some((c) => c.state === 'fail')) return 'fail';
  if (!final || !criteria.every((c) => c.state === 'pass')) return 'open';
  return criteria.some((c) => c.revealed) ? 'passedWithHelp' : 'pass';
}

function withinBound(value: number, bound: MeasureBound, target: number | null): boolean {
  if (bound.min !== undefined && value < bound.min) return false;
  if (bound.max !== undefined && value > bound.max) return false;
  if (bound.target !== undefined) {
    if (target === null) return false;
    if (Math.abs(value - target) > (bound.tol ?? 0)) return false;
  }
  return true;
}

/** Whether a typed answer matches the measured value. */
export function answerMatches(answer: number, expected: number, tol?: number, tolPct?: number): boolean {
  const band = Math.max(tol ?? 0, tolPct !== undefined ? Math.abs(expected) * tolPct / 100 : 0);
  return Math.abs(answer - expected) <= band + 1e-9;
}

/**
 * A1 and R2 explicitly ask for a Kepler ellipse made from the two heights
 * printed in the insertion event. They are the extrema of the next revolution
 * under the full field. The instantaneous osculating ellipse can differ by
 * tens of kilometres, so it cannot serve as the key for those exercises.
 */
function transferAnswers(id: string, event: SimEvent | null): Partial<Record<MeasureId, number>> | undefined {
  if ((id !== 'ipst-a-kepler3' && id !== 'rtaf-elements') || event?.key !== 'evt.targetOrbit') return;
  const { pe, ap } = event.params ?? {};
  if (typeof pe !== 'number' || typeof ap !== 'number' || !Number.isFinite(pe + ap) || pe < 0 || ap < pe) return;
  const rp = R_EARTH / 1e3 + pe, ra = R_EARTH / 1e3 + ap, a = (rp + ra) / 2, mu = MU_EARTH / 1e9;
  return {
    'orbit.semiMajorAxis': a,
    'orbit.eccentricity': (ra - rp) / (ra + rp),
    'orbit.period': 2 * Math.PI * Math.sqrt(a ** 3 / mu) / 60,
    'orbit.speed': Math.sqrt(mu * (2 / rp - 1 / a)),
  };
}

function gradeCriterion(c: Criterion, flight: LessonFlight, final: boolean, answers: LessonAnswers, end: number | undefined, endState: EventState | undefined, transfer?: Partial<Record<MeasureId, number>>): CriterionGrade {
  const state = (s: CriterionState, value: number | null = null, expected?: number | null): CriterionGrade =>
    expected === undefined ? { id: c.id, state: s, value } : { id: c.id, state: s, value, expected };
  switch (c.kind) {
    case 'measure': {
      const def = MEASURES[c.measure];
      const value = def.read(flight, end, endState);
      const target = c.target === 'mission' ? missionTarget(flight, c.measure) : c.target ?? null;
      if (def.over === 'history') {
        if (value !== null && !withinBound(value, c, target)) return state('fail', value);
        return state(final ? (value !== null ? 'pass' : 'fail') : 'passing', value);
      }
      if (!final) return state('pending', null);
      return state(value !== null && withinBound(value, c, target) ? 'pass' : 'fail', value);
    }
    case 'outcome': {
      if (!final) return state(c.is === 'survived' && flight.state.status !== 'failed' ? 'passing' : 'pending');
      const result = assessMissionResult(flight);
      const failed = flight.state.status === 'failed' || result?.outcome === 'failed';
      const ok = c.is === 'target' ? result?.outcome === 'target'
        : c.is === 'orbit' ? !failed && !!result && result.outcome !== 'failed'
        : !failed;
      return state(ok ? 'pass' : 'fail');
    }
    case 'event': {
      const seen = flight.events.find((e) => e.key === c.key);
      if (c.present) return state(seen ? 'pass' : final ? 'fail' : 'pending', seen ? seen.t : null);
      return state(seen ? 'fail' : final ? 'pass' : 'passing', seen ? seen.t : null);
    }
    case 'answer': {
      if (!final) return state('pending');
      const expected = transfer?.[c.measure] ?? MEASURES[c.measure].read(flight, end, endState);
      const typed = answers[c.id];
      if (typed === undefined || !Number.isFinite(typed)) return state('pending', null, expected);
      if (expected === null) return state('fail', typed, expected);
      return state(answerMatches(typed, expected, c.tol, c.tolPct) ? 'pass' : 'fail', typed, expected);
    }
    case 'hook': {
      const hook = LESSON_HOOKS[c.hook];
      if (!hook) return state('fail');
      const r = hook(flight, c.params ?? {}, final, endState);
      return state(r.state, r.value);
    }
  }
}

const near = (a: number | undefined, b: number | undefined, tol: number): boolean =>
  (a === undefined && b === undefined) || (a !== undefined && b !== undefined && Math.abs(a - b) <= tol);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The locked settings the flight did not keep, against the lesson's own mission. */
export function brokenLocks(lesson: Pick<Lesson, 'locked' | 'mission'>, flight: LessonFlight): LockKey[] {
  const m = lesson.mission.mission;
  const cfg = flight.cfg;
  const broken: LockKey[] = [];
  for (const key of lesson.locked) {
    let kept = true;
    switch (key) {
      // T01: a custom rocket is its spec, not only its id, as a custom satellite is (below)
      case 'setup.vehicle': kept = cfg.vehicleId === m.vehicleId && same(cfg.vehicleSpec, m.vehicleSpec); break;
      case 'setup.site': kept = cfg.siteId === m.siteId && (!m.padId || cfg.padId === m.padId); break;
      // D06: a custom satellite is its spec, not only its id (a file could keep the id and change the design)
      case 'setup.satellite': kept = cfg.satelliteId === m.satelliteId && same(cfg.satelliteSpec, m.satelliteSpec); break;
      case 'setup.payloadMass': kept = near(cfg.payloadMassOverride, m.payloadMass, 0.5); break;
      case 'setup.orbit': {
        const a = cfg.orbit, b = m.orbit;
        kept = near(a.perigee, b.perigee, 1) && near(a.apogee, b.apogee, 1) && a.raanMode === b.raanMode
          && (typeof a.inclination === 'number' && typeof b.inclination === 'number' ? near(a.inclination, b.inclination, 1e-6) : a.inclination === b.inclination)
          && near(a.argPerigee, b.argPerigee, 1e-6) && near(a.raan, b.raan, 1e-6) && near(a.ltan, b.ltan, 1e-6)
          && !!a.suborbital === !!b.suborbital
          // a flight on to the station ends somewhere else than the orbit
          && same(cfg.rendezvous, m.rendezvous);
        break;
      }
      case 'setup.launchTime': kept = Math.abs(cfg.launchTime.getTime() - Date.parse(m.launchTime)) < 1000; break;
      case 'setup.failure': kept = cfg.failure.mode === m.failure.mode && (m.failure.mode === 'none'
        || (near(cfg.failure.time, m.failure.time, 1e-6) && cfg.failure.stage === m.failure.stage)); break;
      case 'setup.dynamics.model':
        kept = (cfg.dynamics?.model ?? 'pointMass') === (m.dynamics?.model ?? defaultDynamics(m.vehicleSpec ?? m.vehicleId).model); break;
      case 'setup.guidance': {
        // the lesson's own rocket, a custom one included (T01, map §4.1): `vehicleById` threw for it
        const spec = missionVehicle(m);
        const model = m.dynamics?.model ?? defaultDynamics(spec).model;
        const flown = cfg.guidance as unknown as Record<string, unknown>;
        // numbers to a tolerance; a stored pitch programme (`pitchProgram`) as a whole. A payload
        // with a profile of its own flies its programme (`VehicleSpec.crewedProfile`, `cargoShipProfile`).
        const payload = cfg.payloadMassOverride ?? missionSatellite(m).mass;
        const keeps = (v: typeof spec) => {
          const expected = withOverrides(guidanceForVehicle(v, undefined, model, payload), m.guidanceOverrides) as unknown as Record<string, unknown>;
          return Object.keys(expected).every((k) => typeof expected[k] === 'number' || expected[k] === undefined
            ? near(flown[k] as number | undefined, expected[k] as number | undefined, 1e-6) : same(flown[k], expected[k]));
        };
        kept = (keeps(spec) || keeps(payloadVehicle(spec, missionSatellite(m))))
          && same(cfg.dynamics?.explicitGuidance, m.dynamics?.explicitGuidance);
        break;
      }
      case 'setup.boosterRecovery':
        kept = cfg.boosterRecovery === m.boosterRecovery && (!m.boosterRecovery || same(cfg.recoveryPlan, m.recoveryPlan)); break;
      // the failures struck; whether the FDIR meets them is the student's to choose
      case 'setup.faults': kept = same(cfg.dynamics?.controlFaults?.faults, m.dynamics?.controlFaults?.faults); break;
    }
    if (!kept) broken.push(key);
  }
  return broken;
}

/**
 * Grade a flight. `final` is worked out from the flight unless given (a test
 * may grade a flight it stopped early as ended).
 */
export function gradeLesson(lesson: Lesson, flight: LessonFlight, answers: LessonAnswers = {}, finalOverride?: boolean): LessonGrade {
  const final = finalOverride ?? flightEnded(lesson, flight);
  // T03 review: what goes on changing after the end (the orbit above all) is read at the end, not at the head
  const endEvent = gradingEndEvent(lesson, flight);
  const end = gradingEnd(lesson, flight) ?? undefined;
  const transfer = transferAnswers(lesson.id, endEvent);
  const criteria = lesson.criteria.map((c) => gradeCriterion(c, flight, final, answers, end, endEvent?.state, transfer));
  const lockBroken = brokenLocks(lesson, flight);
  return { lessonId: lesson.id, final, verdict: verdictOf(criteria, lockBroken, final), criteria, lockBroken, t: flight.state.t };
}

/**
 * A grade taken when the flight ended, with the answers checked again as the
 * student types them. The page keeps that grade rather than grading the head
 * of a flight that coasts on (a node that precesses, a payload that
 * separates): the lesson is judged at its end, however long it is watched.
 *
 * An answer whose expected value the student was shown (`revealed`) is
 * checked as any other, and marked as shown: right, the lesson is passed
 * only with help (`passedWithHelp`, owner decision D-6), never unaided.
 */
export function regradeAnswers(lesson: Lesson, frozen: LessonGrade, answers: LessonAnswers = {}, revealed: RevealedAnswers = {}): LessonGrade {
  const criteria = frozen.criteria.map((g) => {
    const c = lesson.criteria.find((x) => x.id === g.id);
    if (c?.kind !== 'answer') return g;
    const typed = answers[c.id];
    const value = typed === undefined || !Number.isFinite(typed) ? null : typed;
    const shown = wasRevealed(c, g.expected, revealed[c.id]) ? { revealed: true } : {};
    if (value === null) return { ...g, state: 'pending' as const, value: null, ...shown };
    const ok = g.expected !== null && g.expected !== undefined && answerMatches(value, g.expected, c.tol, c.tolPct);
    return { ...g, state: ok ? 'pass' as const : 'fail' as const, value, ...shown };
  });
  return { ...frozen, criteria, verdict: verdictOf(criteria, frozen.lockBroken, frozen.final) };
}

/** The answers a lesson still waits for, once the flight has ended (a case lesson's, from the start). */
export function awaitingAnswers(lesson: CatalogLesson, grade: LessonGrade): string[] {
  if (!grade.final) return [];
  const typed: ReadonlyArray<{ id: string; kind: string }> = lesson.criteria;
  return typed.filter((c) => (c.kind === 'answer' || c.kind === 'case') && grade.criteria.find((g) => g.id === c.id)?.state === 'pending').map((c) => c.id);
}
