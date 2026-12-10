# E-1: Lambert, whole (draft interface for a new module src/astro/tools/lambert.ts)

Imports only the base: `V3` of geodesy.ts, `State` of frames.ts, `keplerUniversal` of kepler.ts (tests use it; the module need not).

```ts
export type LambertStatus = 'ok' | 'no-unique-plane' | 'below-minimum-time' | 'invalid';
export interface LambertAnswer {
  status: LambertStatus;
  /** m/s at r1 and at r2; NaN in every number unless status is 'ok' */
  v1: V3; v2: V3;
  /** s. For revolutions >= 1: the least time of flight that has an answer with that count on that way, whatever the
   *  status ('ok' or 'below-minimum-time'). For revolutions = 0: 0 (every positive time has an answer). NaN when the
   *  status is 'invalid' or 'no-unique-plane'. */
  minimumTime: number;
}
/**
 * The two-body orbit from r1 to r2 in dt seconds about a centre of gravitational parameter mu.
 * way: 'short' sweeps the angle between r1 and r2 (under 180 degrees); 'long' sweeps 360 degrees less that angle.
 * revolutions: complete revolutions before arriving, an integer >= 0 (default 0). With 0 the orbit may be an ellipse,
 *   a parabola or a hyperbola; with 1 or more it is an ellipse.
 * branch: for revolutions >= 1 there are two answers above the minimum time; 'left' is the one with the smaller x and
 *   'right' the one with the larger x, where x is Izzo's variable (below). Ignored for revolutions = 0. Default 'left'.
 * status 'no-unique-plane': r1 x r2 is exactly zero in doubles (same or opposite directions), so no plane is defined.
 *   Any other pair is solved, however close to 0 or 180 degrees.
 * status 'below-minimum-time': revolutions >= 1 and dt is below minimumTime.
 * status 'invalid': a non-finite number anywhere, mu <= 0, dt <= 0, r1 = 0 or r2 = 0, revolutions not an integer >= 0, or
 *   an unknown way or branch. Nothing throws.
 */
export function lambert(r1: V3, r2: V3, dt: number, mu: number, way: 'short' | 'long', revolutions?: number, branch?: 'left' | 'right'): LambertAnswer;
/** The largest count of revolutions that has an answer for this dt (0 or more); NaN where lambert would say 'invalid' or
 *  'no-unique-plane'. */
export function lambertMaxRevolutions(r1: V3, r2: V3, dt: number, mu: number, way: 'short' | 'long'): number;
/** 'short' if the short way from r1 to r2 goes round +z (prograde for an equatorial frame) and prograde is asked, or goes
 *  round -z and retrograde is asked; else 'long'. By the sign of (r1 x r2).z; where that is exactly 0 the result is 'short'. */
export function wayFor(r1: V3, r2: V3, prograde: boolean): 'short' | 'long';
/** The least distance from the centre along the arc actually flown from r1 (velocity v1) to r2 (velocity v2):
 *  with revolutions >= 1 the periapsis distance; with 0 the periapsis distance if the arc passes periapsis (the radial
 *  velocity is negative at r1 and positive at r2), else the smaller of |r1| and |r2|. A caller compares it with a
 *  planet's radius: the solver itself knows no planet. */
export function arcMinimumRadius(r1: V3, v1: V3, r2: V3, v2: V3, mu: number, revolutions: number): number;
```

Izzo's variable, so that 'left' and 'right' are defined without reading any implementation (D. Izzo, "Revisiting Lambert's
problem", Celest. Mech. Dyn. Astron. 121, 2015): with c = |r2 - r1|, s = (|r1| + |r2| + c) / 2, lambda = +-sqrt(1 - c/s)
(positive for the short way, negative for the long way), gamma = sqrt(mu s / 2), rho = (|r1| - |r2|) / c,
sigma = sqrt(1 - rho^2), the answer's radial and transverse speeds at r1 are
  Vr1 = gamma [(lambda y - x) - rho (lambda y + x)] / |r1|,   Vt1 = gamma sigma (y + lambda x) / |r1|,   y = sqrt(1 - lambda^2 (1 - x^2)),
so from an answer  x = (lambda (1 - rho) A - B) / (lambda^2 (1 - rho) + (1 + rho))  with A = Vt1 |r1| / (gamma sigma), B = Vr1 |r1| / gamma.
(This closed form for x was derived by the plan's author and is UNCHECKED: check it against the many-digit catalogue.)

Claims to be checked like bounds:
1. Every answer, flown by an exact two-body step for dt, arrives at r2. What bound can hold for every slot of the
   catalogue (the 430 that have an answer), for a correct double implementation, when the step is (a) the many-digit Kepler
   step and (b) the base's `keplerUniversal` in doubles (its own error: PF-15 holds it to 1 mm; measured 3.2e-6 m)?
   The floor is not zero: the best double v1 (the many-digit v1 rounded to doubles) already misses by (d r2/d v1) times half
   a unit in the last place. Measure that floor per slot, and the miss for v1 moved by one unit in the last place.
2. v1 and v2 against the many-digit answers: where is a bound in m/s meaningful (away from 180 degrees and from the minimum
   time, where the problem itself is ill-conditioned)? Propose the rule that says which slots carry a velocity bound, in
   terms a test can compute from the inputs (for example the angle from 180 degrees, dt / minimumTime).
3. minimumTime against the many-digit minimum time: relative accuracy a double implementation reaches.
4. lambertMaxRevolutions equals the many-digit count in every problem, including times within 1e-9 (relative) of a
   minimum time: what should the test demand at the edge (a problem whose dt is within rounding of a minimum time)?
5. The closed form for x above, and that 'left' always has the smaller x in the catalogue.
6. arcMinimumRadius against the many-digit orbit: accuracy; and its use on the audit's 48 null rows reproduces the
   classification kept in tests/fixtures/astro/evidence/p3-precheck/raw/lambert-audit-nulls.txt (24 + 4 below the surface of
   radius 6,378,137 m, 8 above; the 12 collinear ones are 'no-unique-plane' only if r1 x r2 is exactly 0 in doubles: is it,
   for the 6 + 6 rows at 0 degrees and the 12 rows written as 180 degrees?).
7. S14's acceptance for the app's 120 boundary cases is "an answer checked by propagation, 1 m and 1 mm/s". Is 1 m and
   1 mm/s met by a correct double implementation on every one of the audit's rows that has an answer, with what margin?
