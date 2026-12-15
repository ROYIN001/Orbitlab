import type { Craft } from './budget';
import { G0 } from '../physics/constants';

/** Effective area is held fixed during the coast, as are Cd and Cr. */
export interface Vessel extends Craft {
  area: number;
  cd: number;
  cr: number;
}

export const VESSEL_BOUNDS = {
  mass: { min: 10, max: 20000 }, propellant: { min: 0, max: 15000 },
  isp: { min: 50, max: 5000 }, thrust: { min: 0.01, max: 5000 },
  area: { min: 0.01, max: 1000 }, cd: { min: 0.1, max: 5 }, cr: { min: 0, max: 2 },
};

export function validVessel(v: Vessel) {
  return Object.entries(VESSEL_BOUNDS).every(([key, { min, max }]) => {
    const x = v[key as keyof Vessel];
    return Number.isFinite(x) && x >= min && x <= max;
  }) && v.mass - v.propellant >= 1;
}

/** Two instantaneous impulses with a constant specific impulse. Engine-on
 * seconds are an order-of-magnitude check of the impulsive assumption. */
export function expenditure(c: Vessel, departure: number, arrival: number) {
  const ve = G0 * c.isp;
  const usedA = -c.mass * Math.expm1(-departure / ve);
  const coastMass = c.mass * Math.exp(-departure / ve);
  const usedB = -coastMass * Math.expm1(-arrival / ve);
  const used = usedA + usedB;
  return {
    flow: c.thrust / ve, coastMass, used, remaining: c.propellant - used, short: used > c.propellant + 1e-9,
    secondsA: usedA * ve / c.thrust, secondsB: usedB * ve / c.thrust,
  };
}
