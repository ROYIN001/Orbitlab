# E-2: relative motion (draft interface for a new module src/astro/tools/relative.ts)

Imports only the base: `State`, `rswBasis` of frames.ts, `V3` of geodesy.ts, `keplerUniversal` of kepler.ts.

Axes and state. Everything is in the TARGET's radial / along-track / cross-track frame, which turns with the target:
r^ = unit(r_t) (outward), w^ = unit(r_t x v_t) (the orbit normal), s^ = w^ x r^ (along-track; `rswBasis` of the base gives
exactly these). The frame's angular velocity is omega = (r_t x v_t) / |r_t|^2 (about w^, the rate of the true anomaly).
A relative state is six numbers [x, y, z, vx, vy, vz]: x, y, z are the components of (r_c - r_t) along r^, s^, w^;
vx, vy, vz are the components along r^, s^, w^ of the rate of that vector AS SEEN IN THE TURNING FRAME,
(v_c - v_t) - omega x (r_c - r_t).

```ts
export type Rel6 = readonly [number, number, number, number, number, number];
/** Exact (no linearization). */
export function relativeState(target: State, chaser: State): Rel6;
/** The inverse, exact. */
export function absoluteState(target: State, rel: Rel6): State;
/** Clohessy-Wiltshire (Hill): the 6 x 6 transition matrix over dt for a circular target orbit of mean motion n (rad/s),
 *  row-major, 36 numbers, for the state above. With c = cos(n dt), s = sin(n dt):
 *  rows: [4-3c, 0, 0, s/n, 2(1-c)/n, 0], [6(s - n dt), 1, 0, -2(1-c)/n, (4s - 3 n dt)/n, 0], [0, 0, c, 0, 0, s/n],
 *        [3ns, 0, 0, c, 2s, 0], [-6n(1-c), 0, 0, -2s, 4c-3, 0], [0, 0, -ns, 0, 0, c].  n = 0 or dt non-finite: NaN. */
export function cwMatrix(n: number, dt: number): number[];
/** The same matrix for an elliptic target orbit (0 <= e < 1), by Yamanaka and Ankersen's closed form
 *  (J. Guidance, Control, and Dynamics 25(1), 2002), from the target's state at the start, over dt, for gravitational
 *  parameter mu: it maps a relative state in the target's frame at t0 to the relative state in the target's frame at
 *  t0 + dt. For e = 0 it equals cwMatrix(sqrt(mu / a^3), dt) to rounding. A target that is not on an ellipse: NaN. */
export function yaMatrix(target: State, dt: number, mu: number): number[];
/** The exact two-body answer for comparison: both flown by keplerUniversal, then relativeState. What the linear models
 *  leave out is the difference between this and the matrix applied to rel. */
export function relativeKepler(target: State, rel: Rel6, dt: number, mu: number): Rel6;
```

Bad input: a non-finite number anywhere gives NaN in every number returned; nothing throws.

The reference the plan proposes, to be tried: THE EXACT LINEARIZATION. In mpmath (50 digits or more), with the exact Kepler
step of the Lambert evidence folder (mp_kepler.py), the true transition matrix of the relative state is the derivative of
relativeKepler at rel = 0: column j = (relativeKepler(target, +d e_j) - relativeKepler(target, -d e_j)) / (2 d) with d small
enough (for example 1e-15 m and 1e-18 m/s at 60 digits) that the nonlinear remainder is far below 1e-20. It uses no
closed form of either model, so both closed forms can be held to it.

Claims to be checked like bounds:
1. cwMatrix as written above IS the exact linearization for a circular target, in these axes and this state (signs!).
   Check each of the 36 entries against the exact linearization, in many digits.
2. Yamanaka and Ankersen's closed form, turned from the paper's own axes, scaled coordinates and true-anomaly derivative
   into THIS state (plain metres and m/s in the r^, s^, w^ frame, rates in time): write the closed form out completely in
   this convention (every formula a programmer needs, in order, with no reference to the paper's notation), implement it in
   mpmath and show it equals the exact linearization for e in {0, 1e-8, 0.001, 0.01, 0.1, 0.3, 0.5, 0.728312, 0.9}, several
   start anomalies (0, 60, 135, 180, 270 degrees) and dt from 10 s to five revolutions, to the precision the difference
   quotient allows. This written-out closed form is the most important thing you hand back: the plan will print it.
   Say what happens as e -> 0 and whether the form needs e > 0 anywhere (a division by e).
3. In IEEE doubles (plain Python floats), what a correct implementation of each matrix leaves against the many-digit one.
   Decide the form of bound that is meaningful: entries of the matrix differ in size by many orders (1, 1/n, n) and some
   entries cancel for small n dt (1 - cos, s - n dt, 4s - 3 n dt). Options: each 3 x 3 block against the largest entry of
   that block; or the matrix applied to stated relative states. Show which wrong variants each form catches.
4. relativeState and absoluteState: round trip in doubles for separations from 1 mm to 1,000 km at radii 6,778 km and
   42,164 km; what a double carries (the difference r_c - r_t loses digits when the two are close: say what bound is
   honest, absolute in metres rather than relative).
5. The size of what the linear model leaves out, for a table the tool can show: for separations of 10 m, 1 km and 50 km
   (radial, along-track and cross-track offsets, and a 1 m/s along-track rate), after a quarter, one and five revolutions,
   circular and e = 0.1 and e = 0.728312: |matrix applied - relativeKepler| in metres. And whether relativeKepler in doubles
   (two keplerUniversal steps differenced) is itself accurate enough to show that: its noise for a 10 m separation at
   42,164 km (the base's Kepler step is good to about 3e-6 m).
6. "For e = 0 yaMatrix equals cwMatrix to rounding": measured, with the target built from a state (so e is 1e-16, not 0).

Wrong variants your bounds must catch (run each): the sign of the Coriolis terms flipped (2s entries); velocity taken as
the inertial difference without the omega x rho term; along-track and radial axes swapped; mean motion used where the
eccentric form needs the true-anomaly rate; mu ignored (a fixed Earth value used while the case uses another mu).
