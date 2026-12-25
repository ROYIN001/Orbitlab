/**
 * The heights at which a first upper-stage burn is cut off, as bare numbers: `planMission` reads them on every flight, and it is in the code every page loads.
 * The flights and documents they come from are in src/data/insertion-practice.ts, which only the search for an ascent loads; it hands these on.
 */

/**
 * The height at which the first burn of a flight to a high transfer ends, where it is not the target's own perigee: the orbit runs from there to the target's
 * perigee, where the second burn is made (`TRANSFER_PARKING`, src/data/insertion-practice.ts). Falcon's cut-off is low and the orbit rises: Es’hail 2 and Telstar 19 VANTAGE were level at 164 to 165 km, for
 * perigees of about 185 and 244 km (webcast telemetry). The Japanese vehicles' is high and the orbit falls, m above the perigee: H-IIA F31 21 km and
 * F34 42 km, H3 F9 82 km and F8 76 km (JAXA's launch plans, first cut-off against the perigee of the transfer).
 */
const PARKING_CUTOFF: Readonly<Record<string, { altitude: number } | { above: number }>> = {
  falcon9: { altitude: 165e3 },
  falconheavy: { altitude: 165e3 },
  h2a202: { above: 30e3 },
  h3: { above: 79e3 },
};
/** The cut-off for a target's `perigee`, m. */
export function parkingCutoff(vehicleId: string, perigee: number): number {
  const rule = PARKING_CUTOFF[vehicleId];
  return !rule ? perigee : 'above' in rule ? perigee + rule.above : Math.min(perigee, rule.altitude);
}

/** A low circle's own cut-off, m: for a target lower than `lowTarget.below`, but not one below `straightBelow`, which is reached in one burn. Read on webcast overlays (`LOW_INSERTION`). */
export const LOW_TARGET = { falcon9: { lowTarget: { below: 300e3, altitude: 140e3 }, straightBelow: 260e3 } } as const;

/**
 * The launch vehicles whose own guidance ends its first burn low too (`insertionAltitudeFor`, src/physics/mission.ts): at `parkingCutoff` on the way to an orbit
 * with both ends high, and not at the plan's 200 km, and at `LOW_TARGET`'s height for a low circle, and not straight at it. `lowTargetFrom`: the lightest
 * payload, kg, that goes there: the lightest a flight shows (Starlink 17-12: 24 satellites of 575 kg, cut off at 139 km). To 97.6° straight in ran the stage
 * dry with it, and from 13.1 t up. A stack with 5 t staged higher and swung its nose 7.5° on the way down to the low orbit (0.3° straight in).
 * Not in it: Vega-C, whose own guidance has not been compared so.
 */
export const OWN_LOW_INSERTION: Readonly<Record<string, { lowTargetFrom: number; lowTarget: { below: number; altitude: number }; straightBelow: number }>> = {
  falcon9: { lowTargetFrom: 13.8e3, ...LOW_TARGET.falcon9 },
};
