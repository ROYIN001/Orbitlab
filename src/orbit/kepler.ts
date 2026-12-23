/**
 * The orbit playground's physics (roadmap O01, docs/ROADMAP-PART2-3.md): an
 * orbit given by its classical elements, carried forward by Kepler's equation
 * and, when asked, by the secular drift the Earth's bulge (J2 and the zonal
 * terms above it) gives the node, the perigee and the mean motion; what the orbit is (period, speeds,
 * energy, the ground track's shift); Kepler's three laws as numbers that can
 * be checked; and Newton's cannon.
 *
 * DOM-free, SI units and radians, the simulator's ECI frame
 * (src/physics/orbital.ts, whose conversions it uses). The mean elements here
 * are Brouwer's, and their secular rates are those of src/astro/tools/drift.ts:
 * J2 to the second order and the other even zonals to degree 20 (OE-9 step 2).
 * The drawing, the sun-synchronous inclination and the repeat orbit all read
 * them, and the launch planner takes its sun-synchronous inclination from the
 * same function; tests/kepler.test.ts holds the published repeat cycles of
 * Earth-observation satellites to them.
 */
import { MU_EARTH, OMEGA_EARTH, R_EARTH, TWO_PI } from '../physics/constants';
import {
  elementsFromState, meanFromTrue, perifocalToEci, stateFromElements, trueFromMean, wrap2pi, wrapPi,
} from '../physics/orbital';
import { cross, type Vec3 } from '../physics/vec3';
import { groundPoint } from './ground-point';
import { ltanOfRaan, raanForLtan, sunTrack } from '../astro/base/ltan';
import { PRECESSION_RATE, SUN_RATE } from '../astro/base/sun-rate';
import { driftRates, sunSyncByDrift } from '../astro/tools/drift';
import { siderealAngle } from './earth-turn';
import { tableEop } from './eop-table';

/** An orbit at an epoch: mean classical elements, and where on it the satellite is then. */
export interface Orbit {
  /** semi-major axis, m */
  a: number;
  e: number;
  /** inclination, right ascension of the ascending node, argument of perigee, rad */
  i: number;
  raan: number;
  argp: number;
  /** mean anomaly at the epoch, rad */
  m0: number;
  /** the epoch, Julian date (UTC) */
  jd0: number;
}

/** An orbit from its perigee and apogee altitudes above the equatorial radius, m. */
export function apsidesToAE(perigeeAlt: number, apogeeAlt: number): { a: number; e: number } {
  const rp = R_EARTH + Math.min(perigeeAlt, apogeeAlt), ra = R_EARTH + Math.max(perigeeAlt, apogeeAlt);
  return { a: (rp + ra) / 2, e: (ra - rp) / (ra + rp) };
}

/**
 * The orbit a state vector is on (osculating elements taken as the mean ones),
 * at Julian date `jd`. An equatorial ellipse has no node for its perigee to
 * be measured from: `elementsFromState` then leaves ω at 0 and measures ν
 * from the perigee, so here Ω is 0 and ω is the body's longitude less that ν.
 * The two always add up to where the body is, however poorly a small e fixes
 * the perigee, and the elements give back the state they came from — the orbit
 * after a GTO→GEO plane change is one (O02).
 */
export function orbitFromState(r: Vec3, v: Vec3, jd: number): Orbit {
  const el = elementsFromState(r, v);
  let { raan, argp } = el;
  const h = cross(r, v);
  const hm = Math.hypot(h.x, h.y, h.z);
  if (Math.hypot(h.x, h.y) <= 1e-10 * hm) {
    // the body's longitude, measured the way the orbit turns (clockwise for a retrograde one)
    const longitude = Math.atan2(r.y, r.x);
    if (el.e > 1e-10) {
      raan = 0;
      argp = wrap2pi((h.z >= 0 ? longitude : -longitude) - el.nu);
    } else if (h.z < 0) {
      // `elementsFromState` measures a circle's ν eastward whichever way the body goes
      raan = 0; argp = 0;
      el.nu = wrap2pi(-longitude);
    }
  } else {
    // Near the x axis the arccosine of `elementsFromState` holds the node to 1.5e-8 rad only, up to 0.1 m of a low
    // orbit: more than a rendezvous may miss by. Below 1e-12 rad, 0.04 mm of the largest orbit here, its 0 is kept.
    const across = Math.abs(h.x) / Math.hypot(h.x, h.y);
    if (across > 1e-12 && across < 1e-4) raan = wrap2pi(Math.atan2(h.x, -h.y));
  }
  if (el.e !== 1 && Math.abs(el.e - 1) < 1e-4) {
    const hyperbolic = el.e > 1, delta = Math.abs(el.e - 1);
    const nu = Math.atan2(Math.sin(el.nu), Math.cos(el.nu));
    const anomaly = hyperbolic ? 2 * Math.atanh(Math.sqrt(delta / (1 + el.e)) * Math.tan(nu / 2))
      : Math.atan2(Math.sqrt(delta * (1 + el.e)) * Math.sin(nu), el.e + Math.cos(nu));
    // Keep a tiny signed phase; wrapping it around 2pi loses handoff time.
    const m0 = delta * anomaly + el.e * anomalyRemainder(anomaly, hyperbolic);
    // The energy is a subtraction of nearly equal terms here. Keep the
    // returned a/e pair consistent with the well-conditioned angular momentum.
    const a = hm * hm / MU_EARTH / ((1 - el.e) * (1 + el.e));
    return { a, e: el.e, i: el.i, raan, argp, m0, jd0: jd };
  }
  return { a: el.a, e: el.e, i: el.i, raan, argp, m0: el.e < 1 ? meanFromTrue(el.nu, el.e) : hyperbolicMeanFromTrue(el.nu, el.e), jd0: jd };
}

// ─── a hyperbola (a transfer fast enough to escape, O02) ────────────────────

/** The hyperbolic mean anomaly e sinh H − H at true anomaly ν (e > 1). */
export function hyperbolicMeanFromTrue(nu: number, e: number): number {
  const nuW = wrapPi(nu);
  const H = 2 * Math.atanh(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nuW / 2));
  return e * Math.sinh(H) - H;
}

/** The true anomaly at hyperbolic mean anomaly M (e > 1), by Newton on e sinh H − H = M. */
export function hyperbolicTrueFromMean(M: number, e: number): number {
  let H = Math.asinh(M / e);
  for (let k = 0; k < 60; k++) {
    const f = e * Math.sinh(H) - H - M, d = e * Math.cosh(H) - 1;
    const step = f / d;
    H -= step;
    if (Math.abs(step) < 1e-14 * Math.max(1, Math.abs(H))) break;
  }
  return 2 * Math.atan(Math.sqrt((e + 1) / (e - 1)) * Math.tanh(H / 2));
}

/** Whether the orbit is a closed one that clears the ground. */
export const isBound = (o: Pick<Orbit, 'a' | 'e'>): boolean => o.e >= 0 && o.e < 1 && o.a > 0;
export const perigeeRadius = (o: Pick<Orbit, 'a' | 'e'>): number => o.a * (1 - o.e);
export const apogeeRadius = (o: Pick<Orbit, 'a' | 'e'>): number => o.a * (1 + o.e);
/** The orbit passes below the surface (the equatorial radius): it hits the Earth. */
export const hitsEarth = (o: Pick<Orbit, 'a' | 'e'>): boolean => perigeeRadius(o) < R_EARTH;

// ─── the bulge's secular drift ──────────────────────────────────────────────

export interface SecularRates {
  /** rad/s: the node's regression, the perigee's rotation, and the mean anomaly's rate */
  raanDot: number;
  argpDot: number;
  meanMotion: number;
}

/**
 * Secular rates, against the equinox of date the node is counted from:
 * `driftRates` (src/astro/tools/drift.ts: J2 to the second order, the even
 * zonals to degree 20), with the precession of the equinox added to the node.
 * With `j2` off, the two-body rates: Kepler's orbit, which never turns. An
 * orbit that does not close (e ≥ 1) has no drift either way.
 */
export function secularRates(o: Pick<Orbit, 'a' | 'e' | 'i'>, j2: boolean): SecularRates {
  if (!j2 || o.e >= 1) return { raanDot: 0, argpDot: 0, meanMotion: Math.sqrt(MU_EARTH / (o.a * o.a * o.a)) };
  const d = driftRates(o.a, o.e, o.i);
  return { raanDot: d.node + PRECESSION_RATE, argpDot: d.perigee, meanMotion: d.anomaly };
}

export interface OrbitState {
  /** seconds since the epoch */
  t: number;
  r: Vec3;
  v: Vec3;
  /** true anomaly and the node and perigee as they have drifted, rad */
  nu: number;
  raan: number;
  argp: number;
  /** Greenwich sidereal angle, rad, and the sub-satellite point, rad and m */
  theta: number;
  lat: number;
  lon: number;
  alt: number;
}

/** Stable x − sin(x), or sinh(x) − x, where direct subtraction loses digits. */
function anomalyRemainder(x: number, hyperbolic: boolean): number {
  if (Math.abs(x) > 0.1) return hyperbolic ? Math.sinh(x) - x : x - Math.sin(x);
  let term = x * x * x / 6, sum = term;
  for (let k = 2; k < 10; k++) {
    term *= (hyperbolic ? 1 : -1) * x * x / (2 * k * (2 * k + 1));
    sum += term;
  }
  return sum;
}

/** Existing elliptic/hyperbolic conics close to e=1; not a parabolic model. */
function nearParabolicState(o: Orbit, mean: number, raan: number, argp: number): Pick<OrbitState, 'r' | 'v' | 'nu'> {
  const hyperbolic = o.e > 1, e = o.e;
  if (!hyperbolic) {
    // Retain tiny signed anomalies: adding 2pi before taking a remainder
    // would erase the time since periapsis on a very long-period ellipse.
    mean %= TWO_PI;
    if (mean > Math.PI) mean -= TWO_PI;
    if (mean < -Math.PI) mean += TWO_PI;
  }
  const target = Math.abs(mean), delta = Math.abs(e - 1);
  const equation = (x: number): number => delta * x + e * anomalyRemainder(x, hyperbolic);
  let low = 0, high = hyperbolic ? Math.max(1, Math.asinh(target / e) + 1) : Math.PI;
  while (hyperbolic && equation(high) < target) high *= 2;
  for (let k = 0; k < 80 && target !== 0; k++) {
    const middle = (low + high) / 2;
    if (middle === low || middle === high) break;
    if (equation(middle) > target) high = middle; else low = middle;
  }
  const anomaly = target === 0 ? 0 : Math.sign(mean) * (low + high) / 2;
  const a = Math.abs(o.a), n = Math.sqrt(MU_EARTH / a ** 3), b = Math.sqrt(delta * (1 + e));
  const half = hyperbolic ? Math.sinh(anomaly / 2) : Math.sin(anomaly / 2);
  const sn = hyperbolic ? Math.sinh(anomaly) : Math.sin(anomaly);
  const cs = hyperbolic ? Math.cosh(anomaly) : Math.cos(anomaly);
  const denominator = delta + 2 * e * half * half;
  // Cartesian eccentric-anomaly coordinates avoid the ill-conditioned
  // p/(1+e*cos(nu)) conversion near a hyperbola's asymptote as well.
  const x = a * (delta - 2 * half * half), y = a * b * sn;
  const rotate = perifocalToEci(o.i, raan, argp);
  return {
    r: rotate({ x, y, z: 0 }),
    v: rotate({ x: -a * n * sn / denominator, y: a * n * b * cs / denominator, z: 0 }),
    nu: hyperbolic ? Math.atan2(y, x) : wrap2pi(Math.atan2(y, x)),
  };
}

/** Where the satellite is `t` seconds after the epoch (on a hyperbola, Kepler's alone). */
export function stateAt(o: Orbit, t: number, j2: boolean): OrbitState {
  const nearParabolic = o.e !== 1 && Math.abs(o.e - 1) < 1e-4;
  if (o.e >= 1) {
    const n = Math.sqrt(MU_EARTH / Math.abs(o.a) ** 3);
    const stable = nearParabolic ? nearParabolicState(o, o.m0 + n * t, o.raan, o.argp) : null;
    const nu = stable?.nu ?? hyperbolicTrueFromMean(o.m0 + n * t, o.e);
    const { r, v } = stable ?? stateFromElements(o.a, o.e, o.i, o.raan, o.argp, nu);
    const theta = siderealAngle(o.jd0 + t / 86400);
    const g = groundPoint(r.x, r.y, r.z, theta);
    return { t, r, v, nu, raan: o.raan, argp: o.argp, theta, lat: g.lat, lon: wrapPi(Math.atan2(r.y, r.x) - theta), alt: g.alt };
  }
  const rates = secularRates(o, j2);
  const raan = wrap2pi(o.raan + rates.raanDot * t), argp = wrap2pi(o.argp + rates.argpDot * t);
  const stable = nearParabolic ? nearParabolicState(o, o.m0 + rates.meanMotion * t, raan, argp) : null;
  const nu = stable?.nu ?? trueFromMean(o.m0 + rates.meanMotion * t, o.e);
  const { r, v } = stable ?? stateFromElements(o.a, o.e, o.i, raan, argp, nu);
  const theta = siderealAngle(o.jd0 + t / 86400);
  const g = groundPoint(r.x, r.y, r.z, theta);
  return { t, r, v, nu, raan, argp, theta, lat: g.lat, lon: wrapPi(Math.atan2(r.y, r.x) - theta), alt: g.alt };
}

// ─── what the orbit is ──────────────────────────────────────────────────────

export interface OrbitFacts {
  /** anomalistic period (two-body), s, and the nodal period with the drift, s */
  period: number;
  nodalPeriod: number;
  revsPerDay: number;
  perigeeAlt: number;
  apogeeAlt: number;
  /** speeds at perigee and apogee (vis-viva), m/s */
  vPerigee: number;
  vApogee: number;
  /** specific orbital energy, J/kg; specific angular momentum, m²/s */
  energy: number;
  h: number;
  /** Kepler's second law: the area the radius sweeps each second, m²/s (h/2) */
  arealVelocity: number;
  /** Kepler's third law: T²/a³, s²/m³ — the same for every orbit of the Earth (4π²/μ) */
  keplerConstant: number;
  /** rad/s */
  raanDot: number;
  argpDot: number;
  /** the ground track's step west at the equator from one ascending node to the next, rad */
  trackShift: number;
  /** the node keeps pace with the Sun to within 1 % (a sun-synchronous orbit) */
  sunSynchronous: boolean;
}

/** The mean Sun's motion along the equator, rad/s (one turn per tropical year). */
export { SUN_RATE };

export function orbitFacts(o: Orbit, j2: boolean): OrbitFacts {
  const n = Math.sqrt(MU_EARTH / (o.a * o.a * o.a));
  const rates = secularRates(o, j2);
  const rp = perigeeRadius(o), ra = apogeeRadius(o);
  const h = Math.sqrt(MU_EARTH * o.a * (1 - o.e * o.e));
  const period = TWO_PI / n;
  const nodalPeriod = TWO_PI / (rates.meanMotion + rates.argpDot);
  return {
    period, nodalPeriod, revsPerDay: 86400 / nodalPeriod,
    perigeeAlt: rp - R_EARTH, apogeeAlt: ra - R_EARTH,
    vPerigee: h / rp, vApogee: h / ra,
    energy: -MU_EARTH / (2 * o.a), h, arealVelocity: h / 2,
    keplerConstant: (period * period) / (o.a * o.a * o.a),
    raanDot: rates.raanDot, argpDot: rates.argpDot,
    trackShift: (OMEGA_EARTH - rates.raanDot) * nodalPeriod,
    sunSynchronous: j2 && Math.abs(rates.raanDot - SUN_RATE) < 0.01 * SUN_RATE,
  };
}

/**
 * The local solar time at the ascending node, hours in [0, 24): 12 h when the node points at the true Sun of date
 * (`ltanOfRaan`, src/astro/base/ltan.ts, with the Earth orientation of `tableEop`). This is the LTAN a sun-synchronous
 * mission is specified by (Landsat's and Sentinel-2's 10:30 is at the descending node, twelve hours from this one), and
 * the one the launch planner's `resolveTarget` aims at: the Orbit tools and Launch read one Sun.
 */
export function nodeLocalTime(raan: number, jd: number): number {
  const u = { a: jd, b: 0 };
  return ltanOfRaan(raan, u, tableEop(u));
}

const sunNow = sunTrack(tableEop);

/**
 * `nodeLocalTime` for a caller that asks at every displayed frame (the playground's readout and its applications' report):
 * the Sun from the cheap route (`sunTrack(tableEop)`, within 1e-10 rad of `sunOfDate`, so within 4e-10 h of the local time
 * `nodeLocalTime` gives), the node counted from it as `ltanOfRaan` counts it. Frames are consecutive, and the route keeps the
 * hour's four nodes, so a frame costs an interpolation, not the frame chain.
 */
export function nodeLocalTimeAtFrame(raan: number, jd: number): number {
  const s = sunNow({ a: jd, b: 0 });
  const h = 12 + (wrap2pi(raan - Math.atan2(s.y, s.x)) * 12) / Math.PI;
  return h >= 24 ? h - 24 : h;
}

/** The node that puts the ascending node at local solar time `hours` (the true Sun's) on Julian date `jd`, rad. */
export function raanForLocalTime(hours: number, jd: number): number {
  const u = { a: jd, b: 0 };
  return raanForLtan(hours, u, tableEop(u));
}

/** The sun-synchronous inclination for this size and shape of orbit (with J2), rad; null where none exists. */
export function sunSynchronousInclination(o: Pick<Orbit, 'a' | 'e'>): number | null {
  return sunSyncByDrift(o.a, o.e);
}

/** `repeatOrbit`: its differences (m, rad), its ends (m, rad) and its most steps. */
const REPEAT_DIFF = { a: 10, i: 1e-5 }, REPEAT_END = { a: 1e-4, i: 1e-11 }, REPEAT_STEPS = 40;

/**
 * The circular orbit whose ground track repeats after `revs` revolutions in
 * `days` days, sun-synchronous when `sso` (else at inclination `i`): the
 * semi-major axis at which revs · T_N · (ω⊕ − Ω̇) = days · 2π and, for `sso`,
 * the inclination at which Ω̇ is the Sun's rate, by Newton's method on the
 * rates the track is drawn with (`secularRates`), so the answer closes on the
 * screen. This is how the altitude of an Earth-observation satellite is
 * chosen. No such orbit between 100 and 6 000 km: NaN in both.
 */
export function repeatOrbit(revs: number, days: number, sso: boolean, i = 0): { a: number; i: number } {
  const none = { a: NaN, i: NaN };
  // the two conditions: the track's miss after `days` days, rad, and the node's rate against the Sun's, rad/s
  const miss = (x: number, y: number): { track: number; sun: number } => {
    const r = secularRates({ a: x, e: 0, i: y }, true);
    return {
      track: (revs * TWO_PI / (r.meanMotion + r.argpDot)) * (OMEGA_EARTH - r.raanDot) - days * TWO_PI,
      sun: r.raanDot - SUN_RATE,
    };
  };
  const axisOf = (meanMotion: number): number => Math.cbrt(MU_EARTH / (meanMotion * meanMotion));

  // The start: Kepler's axis for the period alone lies up to 100 km below the root of a retrograde orbit, so the
  // drift at that axis corrects the nodal period and the mean motion that gives it, twice.
  let a = axisOf((revs * OMEGA_EARTH) / days), inc = i;
  for (let k = 0; k < 2; k++) {
    if (sso) inc = sunSyncByDrift(a) ?? 0.75 * Math.PI;
    const r = secularRates({ a, e: 0, i: inc }, true);
    const ratio = (r.meanMotion + r.argpDot) / Math.sqrt(MU_EARTH / (a * a * a));
    a = axisOf((revs * (OMEGA_EARTH - r.raanDot)) / days / ratio);
  }

  for (let k = 0; k < REPEAT_STEPS; k++) {
    if (!(a >= R_EARTH && a <= R_EARTH + 7000e3)) return none;
    const f = miss(a, inc), fa = miss(a + REPEAT_DIFF.a, inc);
    const trackA = (fa.track - f.track) / REPEAT_DIFF.a;
    let da: number, di = 0;
    if (sso) {
      const fi = miss(a, inc + REPEAT_DIFF.i);
      const sunA = (fa.sun - f.sun) / REPEAT_DIFF.a;
      const trackI = (fi.track - f.track) / REPEAT_DIFF.i, sunI = (fi.sun - f.sun) / REPEAT_DIFF.i;
      const det = trackA * sunI - trackI * sunA;
      da = (f.sun * trackI - f.track * sunI) / det;
      di = (f.track * sunA - f.sun * trackA) / det;
    } else da = -f.track / trackA;
    a += da; inc += di;
    if (Math.abs(da) < REPEAT_END.a && Math.abs(di) < REPEAT_END.i) {
      return a >= R_EARTH + 100e3 && a <= R_EARTH + 6000e3 ? { a, i: inc } : none;
    }
  }
  return none;
}

// ─── the ground track ───────────────────────────────────────────────────────

export interface TrackPoint { t: number; lat: number; lon: number; alt: number }

/**
 * The sub-satellite points from `t0` to `t1` s after the epoch, `n` of them. The latitude here is the geocentric one
 * (the angle of the position above the equator), not the WGS-84 latitude `OrbitState.lat` carries since W-O: the one
 * reader, src/orbit/coverage.ts, takes each point as a direction from the Earth's centre in spherical geometry.
 * The height is the state's (WGS-84).
 */
export function groundTrack(o: Orbit, t0: number, t1: number, n: number, j2: boolean): TrackPoint[] {
  const out: TrackPoint[] = [];
  for (let k = 0; k < n; k++) {
    const t = t0 + ((t1 - t0) * k) / Math.max(1, n - 1);
    const s = stateAt(o, t, j2);
    out.push({ t, lat: Math.asin(s.r.z / Math.hypot(s.r.x, s.r.y, s.r.z)), lon: s.lon, alt: s.alt });
  }
  return out;
}

// ─── Kepler's laws ──────────────────────────────────────────────────────────

/**
 * Kepler's second law, to be seen: the orbit cut into `count` arcs the
 * satellite flies in equal times (equal steps of mean anomaly). Returns the
 * true anomalies of the cuts, `count + 1` of them from perigee round to
 * perigee; the sectors they make with the focus all have the same area.
 */
export function equalTimeCuts(e: number, count: number): number[] {
  const cuts: number[] = [];
  for (let k = 0; k <= count; k++) cuts.push(k === count ? TWO_PI : trueFromMean((TWO_PI * k) / count, e));
  return cuts;
}

/** The area the radius sweeps between two true anomalies, m² (the sector at the focus). */
export function sectorArea(o: Pick<Orbit, 'a' | 'e'>, nu1: number, nu2: number): number {
  // area = (h/2) · Δt, with the time from Kepler's equation
  const h = Math.sqrt(MU_EARTH * o.a * (1 - o.e * o.e)), n = Math.sqrt(MU_EARTH / o.a ** 3);
  let dM = meanFromTrue(wrap2pi(nu2), o.e) - meanFromTrue(wrap2pi(nu1), o.e);
  if (nu2 - nu1 >= TWO_PI - 1e-12) dM = TWO_PI;
  else if (dM < 0) dM += TWO_PI;
  return (h / 2) * (dM / n);
}

// ─── Newton's cannon ────────────────────────────────────────────────────────

export type CannonOutcome = 'impact' | 'orbit' | 'escape';

export interface CannonShot {
  outcome: CannonOutcome;
  /** the path in the plane of the shot, Earth's centre at the origin, the cannon at (0, r₀), m */
  path: { x: number; y: number }[];
  /**
   * when the ball is at each point of the path, s after the shot — from
   * Kepler's second law, dt = r² dν / h, so a drawing that moves the ball by
   * these times shows it slow at the top and fast at the bottom
   */
  times: number[];
  /** the speeds that matter at the cannon's height, m/s: a circle, and escape */
  vCircular: number;
  vEscape: number;
  /** for an impact: how far round the Earth, m along the surface, and how long, s */
  range?: number;
  flightTime?: number;
  /** for an orbit: its period, s, and how high it gets, m above the surface */
  period?: number;
  apogeeAlt?: number;
}

/**
 * Newton's thought experiment (*A Treatise of the System of the World*, 1728):
 * a cannon on a mountain `altitude` m high fires at `speed` m/s, `elevation`
 * rad above the horizontal, with no air. The ball flies a conic about the
 * Earth's centre — an ellipse that meets the ground, a closed orbit, or an
 * escape. The path is the exact Kepler conic, sampled.
 */
export function newtonsCannon(altitude: number, speed: number, elevation = 0, samples = 360): CannonShot {
  const r0 = R_EARTH + altitude;
  const vCircular = Math.sqrt(MU_EARTH / r0), vEscape = Math.sqrt(2 * MU_EARTH / r0);
  // the cannon at (0, r0), firing towards +x (eastward on the drawing)
  const r = { x: 0, y: r0, z: 0 }, v = { x: speed * Math.cos(elevation), y: speed * Math.sin(elevation), z: 0 };
  const hz = r.x * v.y - r.y * v.x; // negative: clockwise, seen from +z
  const energy = speed * speed / 2 - MU_EARTH / r0;
  const hm = Math.abs(hz);
  const p = hm * hm / MU_EARTH;
  const e = Math.sqrt(Math.max(0, 1 + 2 * energy * hm * hm / (MU_EARTH * MU_EARTH)));
  // true anomaly at launch: r0 = p/(1 + e cos ν0), outward speed v_r = (μ/h) e sin ν0
  const vr = (r.x * v.x + r.y * v.y) / r0;
  let nu0 = e > 1e-12 ? Math.acos(Math.max(-1, Math.min(1, (p / r0 - 1) / e))) : 0;
  if (vr < 0) nu0 = -nu0;
  // the polar angle of the path, measured clockwise from the cannon (the drawing's +y axis)
  const at = (nu: number): { x: number; y: number; rr: number } => {
    const rr = p / (1 + e * Math.cos(nu));
    const phi = nu - nu0;
    return { x: rr * Math.sin(phi), y: rr * Math.cos(phi), rr };
  };
  const shot: CannonShot = { outcome: 'orbit', path: [], times: [], vCircular, vEscape };
  if (speed <= 0 || hm === 0) return { ...shot, outcome: 'impact', path: [{ x: 0, y: r0 }], times: [0], range: 0, flightTime: 0 };
  // where r = R, past the launch: cos ν = (p/R − 1)/e
  const cosHit = e > 1e-12 ? (p / R_EARTH - 1) / e : 2;
  const hits = cosHit >= -1 && cosHit <= 1;
  let nuEnd: number;
  if (hits) {
    const nuHit = Math.acos(cosHit); // 0..π: the descending crossing is at 2π − nuHit
    nuEnd = 2 * Math.PI - nuHit;
    if (nuEnd <= nu0) nuEnd += 2 * Math.PI;
    shot.outcome = 'impact';
  } else if (e < 1) {
    nuEnd = nu0 + 2 * Math.PI;
    shot.outcome = 'orbit';
    const a = p / (1 - e * e);
    shot.period = 2 * Math.PI * Math.sqrt(a ** 3 / MU_EARTH);
    shot.apogeeAlt = a * (1 + e) - R_EARTH;
  } else {
    // out along the escape: until the ball is ten Earth radii away, short of the asymptote
    const nuMax = Math.acos(-1 / e) - 1e-6;
    const cosFar = (p / (10 * R_EARTH) - 1) / e;
    nuEnd = Math.min(nuMax, cosFar >= -1 && cosFar <= 1 ? Math.acos(cosFar) : nuMax);
    shot.outcome = 'escape';
  }
  const dNu = (nuEnd - nu0) / samples;
  let time = 0, rPrev = 0;
  for (let k = 0; k <= samples; k++) {
    const pt = at(nu0 + dNu * k);
    if (k > 0) time += ((rPrev * rPrev + pt.rr * pt.rr) / 2) * dNu / hm; // the trapezoid rule on r²/h
    shot.path.push({ x: pt.x, y: pt.y });
    shot.times.push(time);
    rPrev = pt.rr;
  }
  if (shot.outcome === 'impact') {
    shot.range = R_EARTH * (nuEnd - nu0);
    shot.flightTime = conicTime(p, e, nu0, nuEnd);
  }
  return shot;
}

/** Time of flight along an ellipse from ν₁ to ν₂ (ν₂ > ν₁), s. */
function conicTime(p: number, e: number, nu1: number, nu2: number): number {
  const a = p / (1 - e * e), n = Math.sqrt(MU_EARTH / a ** 3);
  const M = (nu: number): number => {
    const turns = Math.floor(nu / (2 * Math.PI));
    return meanFromTrue(nu - 2 * Math.PI * turns, e) + 2 * Math.PI * turns;
  };
  return (M(nu2) - M(nu1)) / n;
}
