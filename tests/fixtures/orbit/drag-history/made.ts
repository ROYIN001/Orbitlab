/**
 * Made element sets and histories for tests/drag-history.test.ts (S20-3B-OE9 section 11, rows H2 to H4), the
 * reference author's.
 *
 * - `setOf` writes an element set whose mean elements are those given: a by its un-Kozai'd mean motion
 *   (n = √(MU_EARTH/a³), the text's reading), the Kozai mean motion found so that the app's SGP4 un-Kozais it back
 *   to that n; e, i, the node and the perigee as they are; no decay terms.
 * - `madeHistory` carries a mean orbit by the app's propagator (mean elements, J2 and drag, B as given, the Sun as
 *   measured) and writes a set at each of its samples: the samples fall where a step ends at or after each mark of
 *   `every` days, so the sets are about `every` days apart.
 */
import { propagate, stateAt, type Activity } from '../../../../src/astro/propagate';
import { jd2 } from '../../../../src/astro/base/time';
import { ballisticFromDecayRate, craftOfB } from '../../../../src/orbit/ballistic';
import { tableEop } from '../../../../src/orbit/eop-table';
import { satrecFrom } from '../../../../src/orbit/sgp4';
import { invjday, type ElementSet } from '../../../../src/orbit/tle';
import { MU_EARTH } from '../../../../src/physics/constants';

export const R_HEIGHT = 6378137;
export const DEG = Math.PI / 180;
/** 1995-01-01 and 2000-01-01, 0 h UTC */
export const JD_1995 = 2449718.5;
export const JD_2000 = 2451544.5;

export interface MeanPoint { t: number; a: number; e: number; i: number; raan: number; argp: number; elnum?: number }

/** An element set of the mean elements given (Julian date `t`, UTC). */
export function setOf(p: MeanPoint): ElementSet {
  const jdEpoch = Math.floor(p.t - 0.5) + 0.5, jdEpochFrac = p.t - jdEpoch;
  const cal = invjday(jdEpoch, jdEpochFrac);
  const jan1 = Date.UTC(cal.year, 0, 1) / 86400000 + 2440587.5;
  const n = Math.sqrt(MU_EARTH / p.a ** 3) * 60; // rad/min
  const el: ElementSet = {
    name: null, satnum: 99999, classification: 'U', intldesg: '', epochYear: cal.year % 100, epochDays: p.t - jan1 + 1,
    jdEpoch, jdEpochFrac, ndot: 0, nddot: 0, bstar: 0,
    inclo: p.i, nodeo: ((p.raan % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), ecco: p.e,
    argpo: ((p.argp % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), mo: 0,
    noKozai: n, elnum: p.elnum ?? 999, revnum: 0,
  };
  for (let k = 0; k < 20; k++) {
    const un = satrecFrom(el).no_unkozai;
    el.noKozai *= n / un;
    if (Math.abs(un / n - 1) < 1e-15) break;
  }
  return el;
}

/** The mean semi-major axis an element set gives as section 11 reads it, m. */
export function aOf(el: ElementSet): number {
  const n = satrecFrom(el).no_unkozai / 60;
  return Math.cbrt(MU_EARTH / (n * n));
}

export interface MadeOrbit { start: number; height: number; e: number; i: number; raan?: number; argp?: number }

/** The mean orbit `o` (perigee `height` m above 6,378,137 m) carried `days` days with B = `b`, a set about every `every` days. */
export function madeHistory(o: MadeOrbit, b: number, activity: Activity, days: number, every: number): ElementSet[] {
  const a = (R_HEIGHT + o.height) / (1 - o.e);
  return madeFrom({ t: o.start, a, e: o.e, i: o.i, raan: o.raan ?? 0, argp: o.argp ?? 0 }, b, activity, days, every);
}

/** The same from mean elements at a Julian date. */
export function madeFrom(p: MeanPoint, b: number, activity: Activity, days: number, every: number): ElementSet[] {
  const { r, v } = stateAt({ a: p.a, e: p.e, i: p.i, raan: p.raan, argp: p.argp, M: 0 }, 0);
  const res = propagate(r, v, jd2(p.t), {
    method: 'mean', state: 'mean', duration: days * 86400, samples: Math.round(days / every),
    forces: { j2: true, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity },
    spacecraft: { ...craftOfB(b), cr: 1 }, eop: tableEop,
  });
  return res.samples.map((s) => setOf({ t: p.t + s.t / 86400, a: s.a, e: s.e, i: s.i, raan: s.raan, argp: s.argp }));
}

/**
 * The same with a set at each of `days` (days from p.t, rising, the first 0) exactly: the propagator carried from
 * each set to the next, so that sets a day or a third of a day apart fall where they are asked for.
 */
export function madeAt(p: MeanPoint, b: number, activity: Activity, days: readonly number[]): ElementSet[] {
  let at = { ...p };
  const out = [setOf(at)];
  for (let k = 1; k < days.length; k++) {
    const { r, v } = stateAt({ a: at.a, e: at.e, i: at.i, raan: at.raan, argp: at.argp, M: 0 }, 0);
    const res = propagate(r, v, jd2(at.t), {
      method: 'mean', state: 'mean', duration: (days[k] - days[k - 1]) * 86400, samples: 1,
      forces: { j2: true, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity },
      spacecraft: { ...craftOfB(b), cr: 1 }, eop: tableEop,
    });
    const s = res.samples[res.samples.length - 1];
    if (res.lifetime !== null) break;
    at = { t: p.t + days[k], a: s.a, e: s.e, i: s.i, raan: s.raan, argp: s.argp };
    out.push(setOf(at));
  }
  return out;
}

/**
 * A history with an engine: as `madeAt`, and after the set at `days[k]` is written the orbit is raised by
 * `lift(k, a, aFrom)` metres, a being the set's mean semi-major axis and aFrom the one the orbit had just after the
 * last raise (or at the start).
 */
export function madeWithEngine(p: MeanPoint, b: number, activity: Activity, days: readonly number[],
  lift: (k: number, a: number, aFrom: number) => number): ElementSet[] {
  const out: ElementSet[] = [];
  let at = { ...p }, aFrom = p.a;
  for (let k = 0; k < days.length; k++) {
    if (k > 0) {
      const next = madeAt(at, b, activity, [0, days[k] - days[k - 1]]);
      if (next.length < 2) break;
      at = { ...pointOf(next[1]), t: p.t + days[k] };
    }
    out.push(setOf(at));
    const up = lift(k, at.a, aFrom);
    if (up !== 0) { at = { ...at, a: at.a + up }; aFrom = at.a; }
  }
  return out;
}

/** The set with the decay term (ṅ/2) whose B, by `ballisticFromDecayRate`, is `b`. */
export function withRate(el: ElementSet, b: number, activity: Activity): ElementSet {
  for (let x = 1e-14; x < 1; x *= 10) {
    const got = ballisticFromDecayRate({ ...el, ndot: x }, activity);
    if (got !== null) return { ...el, ndot: (x * b) / got };
  }
  throw new Error('withRate: no decay term gives a B');
}

/** An element set's mean elements as section 11 reads them. */
export const pointOf = (el: ElementSet): MeanPoint => ({ t: el.jdEpoch + el.jdEpochFrac, a: aOf(el), e: el.ecco, i: el.inclo, raan: el.nodeo, argp: el.argpo, elnum: el.elnum });

/** A standard normal draw from a uniform generator (Box and Muller). */
export const normal = (rnd: () => number): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

/** A small seeded generator (mulberry32), for the draws of H3 and H4. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
