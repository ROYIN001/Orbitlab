/**
 * How far off an element set's satellite may be (roadmap R04; S20 Phase 5,
 * topic 7). An element set carries no statement of its own accuracy, so the
 * error is estimated, and shown as an estimate: one standard deviation,
 * radial, along-track and cross-track.
 *
 * **At the epoch** it is what Flohrer, Krag and Klinkrad found for the whole
 * catalogue of 2008 January 1 by class of orbit ("Assessment and
 * Categorization of TLE Orbit Errors for the US SSN Catalogue", AMOS 2008,
 * Tables 1 and 2). That is each set against an orbit fitted to itself; for
 * navigation satellites, where precise orbits showed 1.4 to 5 times more, the
 * measured figure stands instead (`EPOCH_NAVIGATION`).
 *
 * **With the set's age** it grows, near-circular orbits with a perigee below
 * 25 000 km (`measured`) in all three directions (`GROWTH`), and along the
 * track also by a share (`DRAG_SHARE`) of the displacement that the set's own
 * drag terms make by then: the air thickens and thins with the Sun, and that
 * is how much of the drag turns out wrong. A drag that is wrong by so much
 * along the track puts the height wrong with it, which counts for an object
 * coming down. Where an object's own earlier sets are at hand, the growth is
 * multiplied by how much more or less they scattered than this
 * (`SkyObject.scatter`, src/orbit/set-scatter.ts). The parts add as squares.
 *
 * Where the figures come from: the growth of low orbits and the share of the
 * drag were fitted on debris of Fengyun-1C against its own later sets, of
 * October to December 2026; those of navigation satellites on precise orbits
 * (ESA). They were then judged once on objects kept closed until then: 18 low
 * satellites with precise orbits (4 with sets of 2026, 14 with sets of
 * 2012-13), 28 navigation satellites, and other debris of Fengyun-1C, 1 to 7
 * days from the epoch (docs/development/reports/S20-P5-uncertainty.md, with
 * where they fall short). The growth until then, 1.5 km a day along the track
 * alone (Levit and Marshall 2011), was several times too wide for a low
 * satellite of 2026 and lacked the other two directions; it stays for the
 * orbits that were not judged: geostationary, eccentric and other high ones.
 * For the inclined ones among BeiDou's satellites at 36 000 km the estimate is
 * mostly 2 to 10 times too narrow in height and across the track, and about
 * right along it from the third day (three were compared, too few to put
 * another there).
 *
 * Simplifications, stated as such: nearly the same before and after the epoch
 * (Kelso, AAS 07-127, found it is not; the drag's share differs for objects
 * coming down), no bias (he found one), no correlation between the axes, and
 * no manoeuvre after the epoch.
 *
 * DOM-free; tests/uncertainty.test.ts, tests/set-scatter.test.ts.
 */
import { elementAge, skyFacts, type SkyObject } from './real-sky';

/** One standard deviation, m: radial, along-track, cross-track (Flohrer's U, V, W). */
export interface Sigma { radial: number; along: number; cross: number }

/** The growth of the error with an element set's age, m a day, near-circular orbits: with a perigee below 2 000 km, and to 25 000 km. */
export const GROWTH: Record<'low' | 'mid', Sigma> = {
  low: { radial: 38, along: 120, cross: 38 },
  mid: { radial: 88, along: 276, cross: 34 },
};
/** The share of the displacement by the set's own drag terms that turns out wrong. */
export const DRAG_SHARE = 0.23;
/** At the epoch, m, near-circular orbits of 2 000 to 25 000 km (navigation satellites), against precise orbits. */
export const EPOCH_NAVIGATION: Sigma = { radial: 264, along: 1707, cross: 160 };
/** The growth where none was judged, m a day: of the whole error of four geodetic satellites (Levit and Marshall 2011), put along the track, where Kelso found most of it. */
export const GROWTH_ELSEWHERE = 1500;

export type Band = 'low' | 'mid' | 'high';
/** Flohrer et al. (2008), Table 2, m: by eccentricity (below or above 0.1), perigee height and inclination. */
const TABLE2: Record<'circular' | 'eccentric', Record<Band, readonly (Sigma | null)[]>> = {
  circular: {
    // perigee below 800 km; i < 30°, 30–60°, > 60°
    low: [{ radial: 67, along: 118, cross: 75 }, { radial: 107, along: 308, cross: 169 }, { radial: 115, along: 517, cross: 137 }],
    // 800–25 000 km
    mid: [{ radial: 191, along: 256, cross: 203 }, { radial: 71, along: 228, cross: 95 }, { radial: 91, along: 428, cross: 114 }],
    // above 25 000 km: only the low inclinations (geostationary orbits) are tabulated
    high: [{ radial: 357, along: 432, cross: 83 }, null, null],
  },
  eccentric: {
    low: [{ radial: 2252, along: 4270, cross: 1421 }, { radial: 629, along: 909, cross: 2057 }, { radial: 494, along: 814, cross: 1337 }],
    mid: [{ radial: 1748, along: 3119, cross: 971 }, { radial: 1832, along: 1878, cross: 1454 }, { radial: 529, along: 817, cross: 1570 }],
    high: [{ radial: 402, along: 418, cross: 83 }, { radial: 4712, along: 6223, cross: 1208 }, null],
  },
};

/** Flohrer et al. (2008), Table 1: the averages by regime, m, where Table 2 has no entry. */
const TABLE1: Record<'LEO' | 'MEO' | 'GTO' | 'HEO' | 'GEO', Sigma> = {
  LEO: { radial: 102, along: 471, cross: 126 },
  MEO: { radial: 73, along: 131, cross: 54 },
  GTO: { radial: 1960, along: 3897, cross: 1808 },
  HEO: { radial: 824, along: 1367, cross: 1059 },
  GEO: { radial: 359, along: 432, cross: 86 },
};

/**
 * Flohrer's regimes, by perigee and apogee heights, m. The paper writes the
 * geostationary bounds, 40 164 and 44 164 km, as altitudes; they are the
 * geostationary radius ± 2 000 km, and are read here as radii (heights of
 * 33 786 to 37 786 km).
 */
function regime(hp: number, ha: number): keyof typeof TABLE1 {
  const geoLow = 40164e3 - 6378e3, geoHigh = 44164e3 - 6378e3;
  if (ha < 2000e3) return 'LEO';
  if (hp > geoLow && ha < geoHigh) return 'GEO';
  if (hp > 2000e3 && ha < geoLow) return 'MEO';
  if (hp < 2000e3 && ha > geoLow) return 'GTO';
  return 'HEO';
}

/**
 * The standard deviations at the epoch for an orbit of perigee `hp` and
 * apogee `ha` (m above the equatorial radius), eccentricity `e` and
 * inclination `i` (rad): Table 2's cell, or Table 1's regime where Table 2
 * has none. `from` names which.
 */
export function epochSigma(hp: number, ha: number, e: number, i: number): { sigma: Sigma; from: SigmaSource } {
  const deg = i * 180 / Math.PI;
  const band: Band = hp < 800e3 ? 'low' : hp < 25000e3 ? 'mid' : 'high';
  const col: 0 | 1 | 2 = deg < 30 ? 0 : deg < 60 ? 1 : 2;
  const shape = e < 0.1 ? 'circular' : 'eccentric';
  const cell = TABLE2[shape][band][col];
  if (cell) return { sigma: cell, from: { table: 2, shape, band, inclination: col } };
  const r = regime(hp, ha);
  return { sigma: TABLE1[r], from: { table: 1, regime: r } };
}

/** Which of Flohrer's entries: Table 2's cell, or Table 1's regime. */
export type SigmaSource =
  | { table: 2; shape: 'circular' | 'eccentric'; band: Band; inclination: 0 | 1 | 2 }
  | { table: 1; regime: keyof typeof TABLE1 };

export interface Uncertainty {
  /** days from the element set's epoch (negative before it) */
  age: number;
  /** one standard deviation, m, at that age */
  sigma: Sigma;
  /** their combination, m */
  total: number;
  /** the along-track part as time: how early or late the satellite may be, s */
  timing: number;
  /** what the epoch's values are: one of Flohrer's entries, or the measured one */
  from: SigmaSource | 'navigation';
  /** the growth with age: scaled by the object's own earlier sets, the usual one for such orbits, or 1.5 km a day where none was judged */
  growth: 'own' | 'usual' | 'elsewhere';
}

/** Which measured growth an orbit has; null where none was judged. */
export function measured(o: SkyObject): 'low' | 'mid' | null {
  const hp = skyFacts(o).perigeeAlt;
  return o.sat.ecco >= 0.1 || hp >= 25000e3 ? null : hp < 2000e3 ? 'low' : 'mid';
}

/** How far along the track SGP4's own drag terms carry the set's satellite in `age` days, m (Hoots and Roehrich's secular terms, src/orbit/sgp4.ts). */
export function dragDisplacement(o: SkyObject, age: number): number {
  const s = o.sat, t = age * 1440;
  return Math.abs(s.a * s.radiusearthkm * 1e3 * s.no_unkozai * t * t * (s.t2cof + t * (s.t3cof + t * (s.t4cof + t * s.t5cof))));
}

/**
 * The usual growth alone, one standard deviation, m, `age` days from the
 * epoch, for the orbit and the set's own drag, before the object's own
 * factor; null where none was judged.
 */
export function growthAt(o: SkyObject, age: number): Sigma | null {
  const band = measured(o);
  if (!band) return null;
  const g = GROWTH[band], d = Math.abs(age), drag = DRAG_SHARE * dragDisplacement(o, age);
  // drag that puts it s along the track in a time in which it moves an angle q puts it 4 s / 3 q lower;
  // to first order: up to a seventh too little for an object days from re-entry
  const lower = drag && 4 * drag / (3 * o.sat.no_unkozai * d * 1440);
  return { radial: Math.hypot(g.radial * d, lower), along: Math.hypot(g.along * d, drag), cross: g.cross * d };
}

/** What a tool that takes one growth along the track, m a day, starts from: the growth of the first day, or 1.5 km where none was judged. */
export function alongPerDay(o: SkyObject): number {
  const g = growthAt(o, 1);
  return g ? (o.scatter?.[1] ?? 1) * g.along : GROWTH_ELSEWHERE;
}

/** The estimated uncertainty of a satellite's position at `jd`, from its element set's orbit, drag and age. */
export function uncertaintyAt(o: SkyObject, jd: number): Uncertainty {
  const f = skyFacts(o), a = (f.perigeeAlt + f.apogeeAlt) / 2 + 6378135;
  const { sigma: s0, from } = measured(o) === 'mid' ? { sigma: EPOCH_NAVIGATION, from: 'navigation' as const }
    : epochSigma(f.perigeeAlt, f.apogeeAlt, o.sat.ecco, f.inclination);
  const age = elementAge(o.el, jd), g = growthAt(o, age), own = o.scatter ?? [1, 1, 1];
  // along the track no wider than not knowing where on its orbit it is, and in height no more than its own height
  const sigma: Sigma = g ? {
    radial: Math.min(Math.hypot(s0.radial, own[0] * g.radial), Math.max(s0.radial, f.perigeeAlt)),
    along: Math.min(Math.hypot(s0.along, own[1] * g.along), Math.PI * a / Math.sqrt(3)),
    cross: Math.hypot(s0.cross, own[2] * g.cross),
  } : { ...s0, along: s0.along + GROWTH_ELSEWHERE * Math.abs(age) };
  const total = Math.hypot(sigma.radial, sigma.along, sigma.cross);
  // the mean speed along the orbit: its circumference over its period
  const speed = (2 * Math.PI * a) / f.period;
  return { age, sigma, total, timing: sigma.along / speed, from, growth: !g ? 'elsewhere' : o.scatter ? 'own' : 'usual' };
}
