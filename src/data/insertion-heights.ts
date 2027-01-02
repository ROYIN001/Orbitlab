/**
 * The heights at which a first upper-stage burn is cut off, and how far an ascent turns, as bare numbers: `planMission` and the setup panel read them, and they are in the code every page loads.
 * The flights and documents they come from are in src/data/insertion-practice.ts, which only the search for an ascent loads; it hands these on.
 */

/**
 * The height at which the first burn of a flight to a high transfer ends, where it is not the target's own perigee: the orbit runs from there to the target's
 * perigee, where the second burn is made (`TRANSFER_PARKING`, src/data/insertion-practice.ts). Falcon's cut-off is low and the orbit rises: Es’hail 2 and
 * Telstar 19 VANTAGE were level at 164 to 165 km, for perigees of about 185 and 244 km (webcast telemetry, which counts from the ground below: 160 km above the
 * equatorial radius, from which the app counts). The Japanese vehicles' is high and the orbit falls, m above the perigee: H-IIA F31 21 km and
 * F34 42 km, H3 F9 82 km and F8 76 km (JAXA's launch plans, first cut-off against the perigee of the transfer).
 */
const PARKING_CUTOFF: Readonly<Record<string, { altitude: number } | { above: number }>> = {
  falcon9: { altitude: 160e3 },
  falconheavy: { altitude: 160e3 },
  h2a202: { above: 30e3 },
  h3: { above: 79e3 },
};
/** The cut-off for a target's `perigee`, m. */
export function parkingCutoff(vehicleId: string, perigee: number): number {
  const rule = PARKING_CUTOFF[vehicleId];
  return !rule ? perigee : 'above' in rule ? perigee + rule.above : Math.min(perigee, rule.altitude);
}

/** A low circle's own cut-off, m: for a target lower than `lowTarget.below`, but not one below `straightBelow`, which is reached in one burn. Read on webcast overlays (`LOW_INSERTION`). */
export const LOW_TARGET = { falcon9: { lowTarget: { below: 300e3, altitude: 135e3 }, straightBelow: 260e3 } } as const;

/**
 * The launch vehicles whose own guidance ends its first burn low too (`insertionAltitudeFor`, src/physics/mission.ts): at `parkingCutoff` on the way to an orbit
 * with both ends high, and not at the plan's 200 km, and at `LOW_TARGET`'s height for a low circle, and not straight at it (300 km itself goes low here; the
 * searched ascent takes it through 160 km). `lowTargetFrom`: the lightest payload, kg, that goes there. 12 t is the last whole tonne that the straight climb takes
 * to every circle of the rule that the vehicle's own pads reach on a heading inside their corridor. To the hardest of those, 300 km at the 112.4° where
 * Vandenberg's ends, the booster on a drone ship, 12.1 t arrive with 66 kg left and 12.2 t run the stage dry. With a dogleg Vandenberg is flown to 116.3°:
 * 11.95 t arrive there with 36 kg left and 12 t run it dry, so the floor lies on the limit there.
 * A lighter payload needs no low orbit and pays for it: it stages higher, and has to come down. In six-DOF to 43° the nose swings by 1.3° with 12 t on either way,
 * and by 2.6, 4.1 and 7.0° on the low one with 10, 8 and 5 t (0.3° straight in with 5 t; measured with a cut-off at 140 km).
 * A remix with other stages does not follow it (`fliesOwnStages`, src/physics/mission.ts): the 12 t were measured on these.
 * Not in it: Vega-C, Falcon Heavy, H-IIA and H3, whose own guidance has not been compared so.
 */
export const OWN_LOW_INSERTION: Readonly<Record<string, { lowTargetFrom: number; lowTarget: { below: number; altitude: number }; straightBelow: number }>> = {
  falcon9: { lowTargetFrom: 12e3, ...LOW_TARGET.falcon9 },
};

/**
 * Vehicles whose ascent turns into a plane that lies nearer the equator than the pad, by `upTo` deg at most, where a small kick stage has not the propellant to turn
 * it in orbit: the flight leaves `headingPerDeg` deg from due east toward the equator for each of those, its second stage steers into the plane, and the kick stage
 * turns what is left. The turn takes `cost` m/s times the square of its degrees from what the ascent has to spare (`ascentSpare`).
 */
export const TURNS_IN: Readonly<Record<string, { upTo: number; headingPerDeg: number; cost: number }>> = {
  electron: { upTo: 3.6, headingPerDeg: 6.7, cost: 34.5 },
};
