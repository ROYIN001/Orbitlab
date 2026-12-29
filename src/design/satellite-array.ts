/**
 * A design's array in its orbit (S20 Phase 5, topic 5): which of the array
 * rule's three orbits it is in, whether its array is a wing, and the yearly
 * loss that follows the design. The rule itself is in src/orbit/power.ts
 * (docs/development/plan/S20-P5-satellite.md §3).
 */
import { GEO_ALTITUDE } from '../physics/constants';
import { arrayLossPerYear, type ArrayOrbit } from '../orbit/power';
import type { ArrayMount } from '../orbit/satellite-cores';
import type { SatelliteDesign } from './satellite-spec';

/** An array on wings, which add to the drag and to the sunlit area; the others are the body's own faces. */
export const hasWings = (mount: ArrayMount): boolean => mount === 'tracking' || mount === 'oneAxis' || mount === 'sunSide';

/** The array rule's orbit for a design's, by its mean altitude: low under 2,000 km, geostationary from 200 km under the ring's height up, medium between. */
export function arrayOrbitOf(o: Pick<SatelliteDesign['orbit'], 'perigee' | 'apogee'>): ArrayOrbit {
  const mean = (o.perigee + o.apogee) / 2;
  return mean < 2000e3 ? 'leo' : mean >= GEO_ALTITUDE - 200e3 ? 'geo' : 'meo';
}

/** The yearly loss the rule gives the design's life and orbit; NaN while one of them is not a number (an empty box). */
export function ruleLoss(design: Pick<SatelliteDesign, 'orbit' | 'lifeYears'>): number {
  const { orbit: o, lifeYears } = design;
  return lifeYears >= 0 && [o.perigee, o.apogee, lifeYears].every(Number.isFinite) ? arrayLossPerYear(arrayOrbitOf(o), lifeYears) : Number.NaN;
}

/** The design's yearly loss is the rule's own: not typed, and not an older design's 0.5 %. */
export function lossIsRules(design: Pick<SatelliteDesign, 'orbit' | 'lifeYears' | 'power'>): boolean {
  const own = ruleLoss(design), d = design.power.degPerYear;
  return Object.is(own, d) || Math.abs(own - d) < 1e-9;
}

/**
 * `next` with its yearly loss worked out again where `before` had the
 * rule's own: the loss a year over fifteen years is not that over five. One
 * the student typed, or an older design's, stays. An emptied life box empties
 * the loss with it, and the next life typed brings both back.
 */
export function followLoss(before: SatelliteDesign, next: SatelliteDesign): SatelliteDesign {
  if (!lossIsRules(before) || !Object.is(next.power.degPerYear, before.power.degPerYear)) return next;
  const own = ruleLoss(next);
  return Object.is(own, next.power.degPerYear) ? next : { ...next, power: { ...next.power, degPerYear: own } };
}

/** The yearly loss is empty only because the life or a height it follows is: the box to fill is that one, and the loss comes back with it. */
export const lossAwaits = (design: SatelliteDesign): boolean => Number.isNaN(design.power.degPerYear) && Number.isNaN(ruleLoss(design));

/** The loads in sunlight and in the shadow, W: the bus always, the payload unless the design rests it there. */
export const loadsOf = (p: SatelliteDesign['power']): { dayLoad: number; eclipseLoad: number } =>
  ({ dayLoad: p.payloadW + p.busW, eclipseLoad: p.busW + (p.payloadInEclipse === false ? 0 : p.payloadW) });

/**
 * A design whose payload rests in the Earth's shadow, or works through it.
 * Working is what a design with nothing said does, so it is not written
 * there, and a kept design reads the same.
 */
export function restPayload(design: SatelliteDesign, rests: boolean): SatelliteDesign {
  const { payloadInEclipse: _, ...power } = design.power;
  return { ...design, power: rests ? { ...power, payloadInEclipse: false } : power };
}
