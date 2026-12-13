/** Point-mass force model shared by powered flight, orbit and debris. */
import { OMEGA_EARTH, R_EARTH } from '../constants';
import { AIR_TOP, MSIS_FROM, type FlightEarth } from '../flight-earth';
import { Vec3, v3, sub, cross, norm, addScaled } from '../vec3';
import { atmosphere } from '../atmosphere';
import { dragCoefficient, tumblingDragCoefficient } from '../aero';

/** The Earth's rotation vector, formed once (W-L, Task 3, "Then", item 2): `cross` only reads it. */
const EARTH_RATE = v3(0, 0, OMEGA_EARTH);

/**
 * Acceleration field for the integrator, in the flight's Earth (plan S20-WL, groups (c) and (d)): the field is
 * `earth.gravity(t, r)`, the air's height `earth.height(t, r)` and its density `earth.density(t, r)` (the table
 * below 86 km, NRLMSISE-00 with the flight's indices from 86 km to the 1,000 km top), each at the evaluation's own
 * flight time `t`. NRLMSISE-00 gives the density only: the speed of sound, so the Mach number and the drag
 * coefficient, is the table's at that height. The Monte Carlo `densityFactor` multiplies the density, whatever its
 * model. Every evaluation turns by its own t. The density alone may be held over a step (W-L, Task 3, "Then", item 2,
 * K2's Va1 and Da1): `held`, the density at the step's start (`heldDensity`), is taken in place of `earth.density` by
 * each evaluation whose own height is at or above 86 km; the speed of sound, the Mach number, the drag coefficient,
 * the air's speed and the density factor stay each evaluation's own.
 *
 * `cd0` selects the drag law: undefined keeps the slender-body ascent curve
 * (`dragCoefficient(mach)`, 0.22–0.64), a number is the blunt-body drag
 * coefficient of a tumbling object and is flown through
 * `tumblingDragCoefficient`. Every `Debris` has carried a `cd` since the type
 * was written — 2.2 for a spent upper stage, 1.2 for a booster, 1.5 for a
 * fairing half — and nothing read it (audit item B15), so boosters, stages and
 * fairing halves all fell with 2–7× too little drag and landed too fast and
 * too far downrange.
 */
export function pointMassAcceleration(earth: FlightEarth, thrustAccel: number, dir: Vec3, mass0: number, mdot: number, t0: number, area: number,
  cd0?: number, densityFactor?: number, held = NaN) {
  return (t: number, r: Vec3, v: Vec3): Vec3 => {
    // the air is on WGS-84 (plan S20-WL, group (b)), which lies within 21.4 km under the sphere: above 1,000 km
    // over the sphere there is no air to look up
    const alt = norm(r) - R_EARTH < 1000e3 ? earth.height(t, r) : Infinity;
    let a = earth.gravity(t, r);
    const m = Math.max(1, mass0 - mdot * (t - t0));
    if (thrustAccel > 0) {
      const T = thrustAccel * mass0; // thrust force
      a = addScaled(a, dir, T / m);
    }
    if (alt < 1000e3) {
      const atm = atmosphere(alt);
      const air = alt >= MSIS_FROM && !Number.isNaN(held) ? held : earth.density(t, r);
      const vAir = sub(v, cross(EARTH_RATE, r));
      const vAirMag = norm(vAir);
      if (vAirMag > 0.1 && air > 0) {
        const mach = vAirMag / atm.a;
        const cd = cd0 === undefined ? dragCoefficient(mach) : tumblingDragCoefficient(cd0, mach);
        // G05: a Monte Carlo run's density factor; absent, the flight's air as it is.
        const rho = densityFactor === undefined ? air : air * densityFactor;
        const D = 0.5 * rho * vAirMag * vAirMag * cd * area;
        a = addScaled(a, vAir, -D / (m * vAirMag));
      }
    }
    return a;
  };
}

/**
 * The density to hold over a step that starts at (t, r) (W-L, Task 3, "Then", item 2, K2's Va1 and Da1): NRLMSISE-00's,
 * asked once, where the step starts at or above 86 km and under the drag's 1,000 km top; NaN where it holds nothing.
 * The radius is checked first, as the force checks it, so that no height is asked that the flight would not ask.
 */
export function heldDensity(earth: FlightEarth, t: number, r: Vec3): number {
  if (!(norm(r) - R_EARTH < 1000e3)) return NaN;
  const h = earth.height(t, r);
  return h >= MSIS_FROM && h < AIR_TOP ? earth.density(t, r) : NaN;
}
