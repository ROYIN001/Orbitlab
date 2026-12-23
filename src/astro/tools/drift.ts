/**
 * The averaged rates of an orbit's node, perigee and mean anomaly, in closed form, and the sun-synchronous inclination
 * on them (OE-9 step 2; docs/development/plan/S20-3B-OE9.md, section 9). Orbit draws with these rates and solves its
 * sun-synchronous and repeating orbits on them, and Launch takes the inclination of its sun-synchronous target from
 * them, so what a tool answers is what the picture does. Metres, seconds, radians; the elements are mean ones.
 *
 * - The model. The zonal field to J20 (EGM2008): J2 to the second order, the other even zonals to the first. GM, the
 *   radius and the coefficients C(n,0) = sqrt(2n + 1) times the field's are `EGM2008_20`'s, with J2 = -C(2,0), never
 *   those of src/physics/constants.ts. With n = sqrt(GM/a^3), eta = sqrt(1 - e^2), t = cos i and y = R/(a eta^2):
 *   J2, first order: k = (3/4) J2 y^2, the node -2 k t, the perigee k (5 t^2 - 1), the anomaly 1 + k eta (3 t^2 - 1).
 * - J2, second order. Brouwer (1959), "Solution of the problem of artificial satellite theory without drag", Astron.
 *   J. 64, 378-397: the node and the perigee are his eqs. (41) and (40), as src/astro/propagate/j2-second.ts carries
 *   them, and the anomaly is minus the derivative by L of the secular part of the function F2* printed there.
 * - The even zonals from 4 to 20. Averaged over the anomaly and over the perigee's turn, the potential of degree n is
 *   (GM/a) C(n,0) (R/a)^n Pn(0) Pn(t) eta^-(2n-1) Sn(e), with Sn the sum over k from 0 to (n - 1)/2 of
 *   binomial(n - 1, 2k) binomial(2k, k) (e/2)^2k; Lagrange's equations on it give the three rates.
 * - Nothing is divided by e or by sin i: circular, elliptic, equatorial and retrograde orbits are ordinary points.
 * - Where the perigee a (1 - e) lies inside the Earth the series means nothing. There R/(a eta^2) stops at 1/(1 + e),
 *   its value for a perigee at the surface, in the second order and in the zonals, so that the rates stay of the size
 *   of J2's own and do not jump where the orbit crosses in: a rendezvous tries such arcs on its way to one that flies.
 * - What it leaves out: the odd zonals, which average to nothing over the perigee's turn, and with them the frozen
 *   orbit and every long-period term; the tesserals; the Sun, the Moon and drag; and the second order of the
 *   conversion between mean and osculating elements, which is what is left of the miss of a repeating track flown in
 *   the zonal field (section 9: sun-synchronous up to 0.2 km a cycle to 16 days and 0.7 km on 30, elsewhere up to 0.5 km). The engine that finishes its answer on
 *   Cowell runs is sunsync.ts; it is the reference these rates are held to.
 * - The cosine is the flight's (`flightMath`), as in the other modules that Launch reads: a lesson's recheck replays a
 *   flight with its own elementary functions, and the target's inclination is part of the flight. No other elementary
 *   function is used, and a power is a product.
 * - Nothing throws, nothing is kept between calls, and an argument out of range gives NaN (`driftRates`) or null
 *   (`sunSyncByDrift`).
 */
import { EGM2008_20 } from '../base/egm2008-20';
import { flightMath as Math } from '../base/flight-math';
import { PRECESSION_RATE, SUN_RATE } from '../base/sun-rate';

/** Averaged rates against an equinox held still, rad/s. `anomaly` is the mean anomaly's whole rate, the mean motion included. */
export interface DriftRates { node: number; perigee: number; anomaly: number }

const GM = EGM2008_20.gm;
const RF = EGM2008_20.radius;
const DEGREE = EGM2008_20.degree;
const PI = Math.PI;
/** The unnormalized zonal coefficient C(n,0) of the field. */
const zonal = (n: number): number => Math.sqrt(2 * n + 1) * EGM2008_20.c[(n * (n + 1)) / 2];
const J2 = -zonal(2);

const binomial = (n: number, k: number): number => {
  let b = 1;
  for (let j = 1; j <= k; j++) b = (b * (n - k + j)) / j;
  return b;
};

/** An even zonal: its degree, C(n,0) Pn(0), and the coefficients of Sn in powers of e² (the first is 1). */
interface EvenZonal { n: number; c: number; s: readonly number[] }
const EVEN_ZONALS: readonly EvenZonal[] = (() => {
  const terms: EvenZonal[] = [];
  let legendreAt0 = -0.5; // P2(0), and Pn(0) = −(n − 1)/n Pn−2(0)
  for (let n = 4; n <= DEGREE; n += 2) {
    legendreAt0 *= -(n - 1) / n;
    const s: number[] = [];
    for (let k = 0, quarter = 1; 2 * k <= n - 1; k++, quarter /= 4) s.push(binomial(n - 1, 2 * k) * binomial(2 * k, k) * quarter);
    terms.push({ n, c: zonal(n) * legendreAt0, s });
  }
  return terms;
})();

/** a in m, 0 ≤ e < 1, i in rad, [0, π]. NaN in all three for anything else. */
export function driftRates(a: number, e: number, i: number): DriftRates {
  if (!(a > 0 && a < Infinity && e >= 0 && e < 1 && i >= 0 && i <= PI)) return { node: NaN, perigee: NaN, anomaly: NaN };
  const t = Math.cos(i), t2 = t * t, t4 = t2 * t2;
  const e2 = e * e, eta2 = 1 - e2, eta = Math.sqrt(eta2);
  const y = RF / (a * eta2), most = 1 / (1 + e), x = y < most ? y : most, x2 = x * x; // most is y of a perigee at the surface

  // J2, first order
  const k = 0.75 * J2 * y * y;
  let node = -2 * k * t;
  let perigee = k * (5 * t2 - 1);
  let anomaly = 1 + k * eta * (3 * t2 - 1);

  // J2, second order
  const gamma = (J2 * x2) / 2, g = gamma * gamma;
  node += g * t * ((27 / 8) * eta2 + (9 / 2) * eta - 15 / 8 - ((15 / 8) * eta2 + (27 / 2) * eta + 105 / 8) * t2);
  perigee += g * ((75 / 32) * eta2 + (9 / 4) * eta - 105 / 32 - ((189 / 16) * eta2 + 18 * eta - 135 / 16) * t2
    + ((135 / 32) * eta2 + (135 / 4) * eta + 1155 / 32) * t4);
  anomaly += g * eta * ((75 / 32) * eta2 * (1 - (18 / 5) * t2 + t4) + (3 / 2) * eta * (1 - 6 * t2 + 9 * t4)
    - (45 / 32) * (1 - 2 * t2 - 7 * t4));

  // the even zonals from 4 to 20, first order; p and d are Legendre's Pn(t) and Pn′(t), pOdd and dOdd those of n − 1
  let xn = x2;
  let p = (3 * t2 - 1) / 2, d = 3 * t; // of degree 2
  let pOdd = t, dOdd = 1; // of degree 1
  for (let j = 0; j < EVEN_ZONALS.length; j++) {
    const { n, c, s } = EVEN_ZONALS[j];
    // m Pm = (2m − 1) t Pm−1 − (m − 1) Pm−2 and Pm′ = m Pm−1 + t Pm−1′, for m = n − 1 and m = n
    pOdd = ((2 * n - 3) * t * p - (n - 2) * pOdd) / (n - 1);
    dOdd = (n - 1) * p + t * d;
    p = ((2 * n - 1) * t * pOdd - (n - 1) * p) / n;
    d = n * pOdd + t * dOdd;
    xn *= x2;
    // Sn = 1 + e² tail, and (dSn/de)/e = slope
    let tail = 0, slope = 0;
    for (let m = s.length - 1; m > 0; m--) { tail = tail * e2 + s[m]; slope = slope * e2 + 2 * m * s[m]; }
    const S = 1 + e2 * tail;
    const cx = c * xn;
    const turn = cx * p * ((2 * n - 1) * S + eta2 * slope);
    node -= cx * d * S;
    perigee += turn + cx * t * d * S;
    anomaly += 2 * (n + 1) * cx * eta * p * S - eta * turn;
  }

  const motion = Math.sqrt(GM / (a * a * a));
  return { node: motion * node, perigee: motion * perigee, anomaly: motion * anomaly };
}

/** The most steps of `sunSyncByDrift` and its end, rad. It takes about ten. */
const STEPS = 100, END = 1e-15;

/**
 * The inclination in [90°, 180°] whose node keeps the Sun's rate against the equinox of date, rad; null where none does.
 * The Illinois method: the false position, with the value at an end that stays twice running halved.
 */
export function sunSyncByDrift(a: number, e = 0): number | null {
  const short = (i: number): number => driftRates(a, e, i).node + PRECESSION_RATE - SUN_RATE;
  let lo = PI / 2, hi = PI, fLo = short(lo), fHi = short(hi);
  if (!(fLo < 0 && fHi > 0)) return null;
  let kept = 0; // the end that the last step left in place: −1 the low one, 1 the high one
  let i = hi;
  for (let step = 0; step < STEPS && hi - lo > END; step++) {
    const last = i;
    i = (lo * fHi - hi * fLo) / (fHi - fLo);
    const f = short(i);
    if (f === 0 || Math.abs(i - last) <= END) break;
    if (f < 0) {
      lo = i; fLo = f;
      if (kept === 1) fHi /= 2;
      kept = 1;
    } else {
      hi = i; fHi = f;
      if (kept === -1) fLo /= 2;
      kept = -1;
    }
  }
  return i;
}
