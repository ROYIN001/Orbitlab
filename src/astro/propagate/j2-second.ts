/**
 * J2's averaged rates of the second order (J2²) that the mean-element method carries whenever J2 is on
 * (docs/development/reports/PA-P-propagator.md, "Task 6"): the secular turn of the perigee and the node beyond the
 * first-order rates, and the long-period rates of the eccentricity vector, the inclination and the node, which at the
 * critical inclination, where the first-order perigee stands still, move the perigee's height for years.
 *
 * Source: Brouwer, D. (1959), "Solution of the problem of artificial satellite theory without drag", Astron. J. 64,
 * 378–397. His eq. (29) is the second-order part F2* of the Hamiltonian that is left when the short-period terms
 * have been removed by the determining function S1 of his eq. (15), which is the S1 of short-period.ts: so these
 * are the rates of the very mean elements that `meanFromOsc` gives and `oscFromMean` takes. With L = √(μa),
 * G = L η, η = √(1 − e²), H = G θ, θ = cos I, g the argument of the perigee and k2 = J2 R²/2,
 *
 *   F2* = (μ⁶ k2² / L¹⁰) { (15/32) η⁻⁵ (1 − (18/5) θ² + θ⁴) + (3/8) η⁻⁶ (1 − 6 θ² + 9 θ⁴)
 *         − (15/32) η⁻⁷ (1 − 2 θ² − 7 θ⁴) − (3/16) (η⁻⁵ − η⁻⁷) (1 − 16 θ² + 15 θ⁴) cos 2g },
 *
 * and his canonical equations (7), with K written for his Hamiltonian F*, are dG/dt = ∂K/∂g, dg/dt = −∂K/∂G and
 * dh/dt = −∂K/∂H, with L and H constant: no rate of the semi-major axis. Brouwer goes on to remove the cos 2g term by a second transformation, his eqs. (33)
 * to (38), which divides by 1 − 5 θ² and fails at the critical inclination; here the term stays in the Hamiltonian
 * and acts as a rate, so nothing is divided by 1 − 5 θ². With n = √(μ/a³), γ = J2 R² / (2 a²) (his γ2), s = sin I:
 *
 * - the part without g gives his eqs. (40) and (41), the secular rates of g and h (`turn`, and the first part of
 *   `node`);
 * - the part with cos 2g, in which η⁻⁵ − η⁻⁷ = −e² η⁻⁷ and 1 − 16 θ² + 15 θ⁴ = s² (1 − 15 θ²), gives
 *     de/dt = (3/8) n γ² η⁻⁶ e s² (1 − 15 θ²) sin 2g                       (from dG/dt, G = L η),
 *     dI/dt = −(3/8) n γ² η⁻⁸ e² s θ (1 − 15 θ²) sin 2g                    (H = G θ constant),
 *     dg/dt = −(3/16) n γ² [(5 η⁻⁶ − 7 η⁻⁸) s² (1 − 15 θ²) + e² η⁻⁸ (32 θ² − 60 θ⁴)] cos 2g,
 *     dh/dt = (3/4) n γ² η⁻⁸ e² θ (8 − 15 θ²) cos 2g.
 *
 * For ex = e cos g and ey = e sin g the rates of e and g with cos 2g combine into a forcing that is a polynomial in
 * ex and ey, with e² cos 2g = ex² − ey² and e² sin 2g = 2 ex ey:
 *   dex/dt = C ey − D (ex² − ey²) ey,   dey/dt = C ex + D (ex² − ey²) ex,
 *   C = (3/8) n γ² η⁻⁶ s² (1 − 15 θ²),   D = (3/16) n γ² η⁻⁸ (7 − 144 θ² + 165 θ⁴).
 * Nothing is divided by e, by sin I or by 1 − 5 θ²: a circular orbit, an equatorial one and the critical inclination
 * are ordinary points.
 *
 * Metres, seconds, radians; GM, the radius and J2 are the field's (EGM2008_20, J2 = −√5 C̄(2,0)).
 */
import { EGM2008_20 } from '../base/egm2008-20';
import type { Elements } from './elements';
import { J2_FIELD } from './short-period';

const GM = EGM2008_20.gm;
const RF = EGM2008_20.radius;

/**
 * J2's second-order averaged rates at the mean elements `el`: the secular turn of the perigee `turn` and the rate of
 * the node `node` (secular and long-period), rad/s; the forcing (`fx`, `fy`) of the eccentricity vector
 * (e cos ω, e sin ω), 1/s; and dI/dt, `di`, rad/s.
 */
export function j2SecondRates(el: Elements): { node: number; turn: number; fx: number; fy: number; di: number } {
  const { a, e } = el;
  const gamma = (J2_FIELD * RF * RF) / (2 * a * a);
  const k = Math.sqrt(GM / a ** 3) * gamma * gamma;
  const eta = Math.sqrt(1 - e * e), u6 = eta ** -6, u7 = u6 / eta, u8 = u7 / eta;
  const s = Math.sin(el.i), t = Math.cos(el.i), t2 = t * t;
  const ex = e * Math.cos(el.argp), ey = e * Math.sin(el.argp), c2 = ex * ex - ey * ey;
  const C = 0.375 * k * u6 * s * s * (1 - 15 * t2), D = 0.1875 * k * u8 * (7 - 144 * t2 + 165 * t2 * t2);
  return {
    // Brouwer's eq. (41), and the long-period part
    node: k * t * (3.375 * u6 + 4.5 * u7 - 1.875 * u8 - (1.875 * u6 + 13.5 * u7 + 13.125 * u8) * t2 + 0.75 * u8 * (8 - 15 * t2) * c2),
    // Brouwer's eq. (40)
    turn: k * ((75 / 32) * u6 + 2.25 * u7 - (105 / 32) * u8 - ((189 / 16) * u6 + 18 * u7 - (135 / 16) * u8) * t2
      + ((135 / 32) * u6 + 33.75 * u7 + (1155 / 32) * u8) * t2 * t2),
    fx: (C - D * c2) * ey,
    fy: (C + D * c2) * ex,
    di: -0.75 * k * u8 * s * t * (1 - 15 * t2) * ex * ey,
  };
}
