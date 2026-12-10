/**
 * The averaged rates of the field's zonal terms beyond J2 that the mean-element method carries when the field
 * beyond J2 is on (docs/development/reports/PA-P-propagator.md, "Task 5"): every zonal of `EGM2008_20` from degree 3
 * to the field's degree, 20, to first order, by quadrature of Gauss's variational equations over one revolution of
 * the mean ellipse. J2 is not here (the method has its secular rates and its short-period radius in closed form),
 * nor any tesseral, nor the central term.
 *
 * The force. With u = z / r the sine of the latitude, the zonal part of the potential is
 *   U = (GM / r) Σ C(n,0) (R / r)ⁿ Pn(u),   C(n,0) = √(2n + 1) C̄(n,0) = −Jn,
 * and its gradient is (∂U/∂r) r̂ + (1/r)(∂U/∂u)(ẑ − u r̂) (`zonalPull`). Along the orbit's radial, transverse and
 * normal directions, with θ the argument of latitude (u = sin I sin θ, ẑ·t̂ = sin I cos θ, ẑ·n̂ = cos I), it is
 *   S = ∂U/∂r,   T = g sin I cos θ,   W = g cos I,   g = (1/r) ∂U/∂u.
 *
 * The rates. Gauss's equations for e and ω, combined for ex = e cos ω and ey = e sin ω with the node's share of the
 * perigee's turn (−cos I dΩ/dt) left out, and those for I and Ω, with p = a(1 − e²) and h = √(GM p):
 *   dex/dt = [ p S sin θ + T ((p + r) cos θ + r ex)] / h,
 *   dey/dt = [−p S cos θ + T ((p + r) sin θ + r ey)] / h,
 *   dI/dt = r cos θ W / h,   sin I dΩ/dt = r sin θ W / h.
 * Nothing is divided by e or by sin I, so a circular or an equatorial orbit is an ordinary point; the front's
 * `advance` carries the node through the inclination vector where sin I is small and gives the perigee the node's
 * share. The semi-major axis has no averaged rate: the force has a potential that does not depend on the time.
 *
 * The average over the time is taken at equal steps of the true anomaly ν, with dM = (r/a)² dν / √(1 − e²). In ν
 * the integrand of degree n is a trigonometric polynomial of degree 2n + 1 at most ((1 + e cos ν)ⁿ from the powers
 * of 1/r left after the weight, n from Pn or n − 1 from its derivative, and the factors of sin θ and cos θ), so
 * `POINTS` equal steps, more than 2 · 20 + 1, give its mean to rounding at every eccentricity; the report has the
 * convergence table.
 *
 * Metres, seconds, radians; the elements' frame has z along the axis the field turns about.
 */
import { EGM2008_20 } from '../base/egm2008-20';
import type { Elements } from './elements';

const GM = EGM2008_20.gm;
const RF = EGM2008_20.radius;
const DEGREE = EGM2008_20.degree;
/** The unnormalized zonal coefficients C(n,0) of the field at index n; 0 below degree 3. */
const C_ZONAL = Float64Array.from({ length: DEGREE + 1 }, (_, n) => (n < 3 ? 0 : Math.sqrt(2 * n + 1) * EGM2008_20.c[(n * (n + 1)) / 2]));
/** (n + 1) C(n,0), and the recursion's (2n − 1)/n and (n − 1)/n, at index n. */
const C_RADIAL = C_ZONAL.map((c, n) => (n + 1) * c);
const LEGENDRE_A = Float64Array.from({ length: DEGREE + 1 }, (_, n) => (n === 0 ? 0 : (2 * n - 1) / n));
const LEGENDRE_B = Float64Array.from({ length: DEGREE + 1 }, (_, n) => (n === 0 ? 0 : (n - 1) / n));
/** Equal steps of the true anomaly in one revolution. */
const POINTS = 48;

/**
 * The pull of the zonals of degree 3 to 20 at the distance `r` from the centre and the sine `u` of the latitude, m/s²:
 * the acceleration is `radial` · r̂ + `axial` · (ẑ − u r̂). Legendre's polynomials and their derivatives by
 * n Pn = (2n − 1) u Pn−1 − (n − 1) Pn−2 and Pn′ = n Pn−1 + u Pn−1′.
 */
export function zonalPull(r: number, u: number): { radial: number; axial: number } {
  const k = RF / r;
  let p0 = 1, p1 = u, d1 = 1, q = k, sr = 0, su = 0;
  for (let n = 2; n <= DEGREE; n++) {
    const p = LEGENDRE_A[n] * u * p1 - LEGENDRE_B[n] * p0, d = n * p1 + u * d1;
    q *= k;
    sr += C_RADIAL[n] * q * p;
    su += C_ZONAL[n] * q * d;
    p0 = p1; p1 = p; d1 = d;
  }
  const g = GM / (r * r);
  return { radial: -g * sr, axial: g * su };
}

/**
 * The zonals' averaged rates at the mean elements `el`: the forcing (`fx`, `fy`) of the eccentricity vector
 * (e cos ω, e sin ω) without the node's share of the perigee's turn, 1/s; dI/dt, `di`, rad/s; and sin I dΩ/dt,
 * `sNode`, rad/s, the rate of the inclination vector sin I (cos Ω, sin Ω) at right angles to the node.
 */
export function zonalRates(el: Elements): { fx: number; fy: number; di: number; sNode: number } {
  const { a, e } = el;
  const p = a * (1 - e * e), h = Math.sqrt(GM * p);
  const sI = Math.sin(el.i), cI = Math.cos(el.i), cw = Math.cos(el.argp), sw = Math.sin(el.argp);
  const ex = e * cw, ey = e * sw;
  // the share of the revolution's time in one step of ν, less its factor r²
  const share = 1 / (POINTS * a * a * Math.sqrt(1 - e * e));
  let fx = 0, fy = 0, di = 0, sNode = 0;
  for (let k = 0; k < POINTS; k++) {
    const nu = (2 * Math.PI * k) / POINTS, cn = Math.cos(nu), sn = Math.sin(nu);
    const r = p / (1 + e * cn);
    const ct = cw * cn - sw * sn, st = sw * cn + cw * sn;
    const pull = zonalPull(r, sI * st);
    const S = pull.radial, T = pull.axial * sI * ct, W = pull.axial * cI;
    const w = (share * r * r) / h;
    fx += w * (p * S * st + T * ((p + r) * ct + r * ex));
    fy += w * (-p * S * ct + T * ((p + r) * st + r * ey));
    di += w * r * ct * W;
    sNode += w * r * st * W;
  }
  return { fx, fy, di, sNode };
}
