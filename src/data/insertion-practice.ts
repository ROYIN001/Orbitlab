import type { SatelliteKind } from '../types';
import { LOW_TARGET } from './insertion-heights';
export { OWN_LOW_INSERTION, parkingCutoff } from './insertion-heights';

/**
 * The launch vehicles whose operators give two burns as the way into a low circular orbit: up to an ellipse that only
 * touches the target's height, a coast, and a burn there (plan S20-LV, §2 step 5). `planMission` picks the low orbit: for a
 * vehicle whose last stage must do more of the climb (Electron, Vega-C) it is a circle near 200 km, not the ellipse. The others go straight in: MHI draws
 * H-IIA's low-orbit capability for "1 burn mode", and the H3 and PSLV flights of S20-LV §3 had one cut-off, at the target.
 */
export const TWO_BURN_INSERTION: Readonly<Record<string, true>> = { falcon9: true, falconheavy: true, ariane64: true, vegac: true, electron: true };

/**
 * The launch vehicles whose last stage, with thrust and propellant to spare for a light payload, takes it to a low
 * circular orbit in one long burn: no second start to depend on, and a shorter mission. The burn is at full thrust to the mission time `from`, s, and
 * at `share` of it after that, so that the stage still climbs while its speed comes. Falcon 9's webcasts: NAOS (465 km) and CSG-3 (620 km) come down from
 * full thrust at about T+375 s and T+350 s, to 58 or 59 % of it on the masses worked out here; the share is the lowest SpaceX prints (S20-LV §24). Only while a
 * reserve is left (`ONE_BURN_RESERVE`); a heavier payload takes the two burns above. Webcast and press-kit times, burn by
 * burn: one of 461 to 470 s for SAOCOM 1A and 1B (3.1 t, 620 km) and PACE (1.7 t, 677 km), of 378 s for PAZ (514 km), of 398 s
 * for Formosat-5 (0.5 t, 720 km); two for the RADARSAT Constellation (4.3 t, 600 km) and Iridium NEXT (9.6 t, 625 km), but also for
 * COSMO-SkyMed CSG-2 (2.2 t, 620 km), which no rule of payload and height explains. Not in it: Falcon Heavy, no flight of which
 * went to such an orbit.
 */
export const ONE_BURN_FIRST: Readonly<Record<string, { share: number; from: number }>> = { falcon9: { share: 0.64, from: 350 } };
/**
 * What a single burn must leave in the last stage, a share of its load: its own way back down and a flight performance reserve. SAOCOM 1A, PACE and CSG-3, flown
 * so, leave 3.1 to 3.8 % in the model; the RADARSAT Constellation and OneWeb 21, which took two burns, would have left 2.2 and 2.1 %.
 */
export const ONE_BURN_RESERVE = 0.027;
/**
 * The heaviest payload taken so, kg: Iridium NEXT 6 with GRACE-FO (about 6.46 t) went to 490 km in one burn, by its webcast telemetry; the 9.6 t of ten
 * Iridium NEXT took two to 625 km with the first stage flown back and with it expended alike (NEXT 7 and NEXT 5).
 * To an orbit no higher than the low insertion of the two burns, one burn is all there is (Crew Dragon, 12.1 t to about 200 km).
 */
export const ONE_BURN_HEAVIEST = 6500;
/**
 * The least inclination of an orbit reached so, deg: every one of those flights went to a polar or a sun-synchronous orbit. CHORUS (2.8 t, 600 km, 53.5 deg)
 * and Globalstar-2R (4 t, 900 km, 52 deg) took two burns.
 */
export const ONE_BURN_INCLINATION = 80;
/** The payloads never taken so: a rideshare dispenser. Transporter 12, 14, 16, 17 and 18 all ended their first burn near 160 km and lit again (S20-LV §23). */
export const ONE_BURN_NOT_WITH: readonly SatelliteKind[] = ['cubesats'];

/**
 * The launch vehicles whose first upper-stage burn, on a flight to a high transfer, ends on a near-circular parking orbit; the
 * second burn, at a node, does the rest. Not in it: PSLV, whose fourth stage goes straight into the transfer, and Ariane 64, for which no
 * height or speed at a first cut-off was found.
 */
export const TRANSFER_PARKING: Readonly<Record<string, true>> = { falcon9: true, falconheavy: true, h2a202: true, h3: true };

/** The launch vehicles whose last stage takes a high ellipse in one burn of its whole load, after a coast: it ends past the perigee, still climbing. */
export const ELLIPSE_IN_ONE_BURN: Readonly<Record<string, true>> = { pslvxl: true };

/**
 * The path these launch vehicles leave the atmosphere on. Their published flights pass one height at one time whatever they carry and wherever they go
 * (`altitude`, m, at `t` s), so a light payload does not climb steeper there, as the most mass left in orbit would have it. A flight into a high ellipse
 * has a lower path of its own on PSLV (`transferAltitude`), and one whose booster flies back to the launch site a steeper one on Falcon 9
 * (`returnAltitude`). Not in it: Falcon Heavy, for which no two flights with heights were found,
 * and Electron, whose flights were found on 28 December 2026 and whose climb is held back (#377).
 */
export const BOOST_PATH: Readonly<Record<string, { t: number; altitude: number; transferAltitude?: number; returnAltitude?: number }>> = {
  falcon9: { t: 117, altitude: 37.7e3, returnAltitude: 43.4e3 },
  h2a202: { t: 108, altitude: 54.5e3 },
  h3: { t: 116, altitude: 43e3 },
  vegac: { t: 145, altitude: 63e3 },
  ariane64: { t: 143, altitude: 86e3 },
  pslvxl: { t: 109, altitude: 69e3, transferAltitude: 57e3 },
};

/**
 * The share of the first stage's load still in it at the published cut-off. The app's H3 core burns its largest load to T+315 to 321 s at the published thrust
 * and Isp, where the plans of four flights cut it off at T+298 to 303 s, at a speed the model has at that time.
 */
export const CORE_LEFT: Readonly<Record<string, { share: number }>> = {
  h3: { share: 0.051 },
};

type Points = readonly (readonly [number, number])[];
type ThrottleRow = { kg: number; points: Points };
/**
 * The throttle a first stage flies, [s from lift-off, share of its thrust], where its flights show it, for a `light` payload and a `heavy` one (kg) and
 * between them for one between. Falcon 9's is worked out from the speed on the overlay: the thrust the vehicle's published masses need at each second to gain
 * what 42 flights gain. All of them fly the published full thrust, then about three quarters of it through the speed of sound, 93.5 % after it, and 95.5 % from
 * T+110 s (94.5 and 96.5 % on the heavier second stage flown until 2026-12-29). The payload moves only the bucket: it comes later, and is shorter, the heavier the payload is. The overlay's speed is read as 3 s late (S20-LV §18).
 */
export const BOOST_THROTTLE: Readonly<Record<string, { light: ThrottleRow; heavy: ThrottleRow; returning: Points }>> = {
  falcon9: {
    light: { kg: 5e3, points: [[45, 1], [47.5, 0.74], [59, 0.74], [62.5, 0.935], [100, 0.94], [110, 0.955]] },
    heavy: { kg: 16.5e3, points: [[51, 1], [53.5, 0.74], [55.7, 0.75], [60, 0.935], [100, 0.94], [110, 0.955]] },
    returning: [[46, 1], [48.5, 0.74], [55.5, 0.75], [60, 0.935], [100, 0.94], [110, 0.955]],
  },
};
/** The throttle points for a payload of `kg`; `returns`: the booster flies back to land. */
export function boostThrottleFor(vehicleId: string, kg: number, returns: boolean): Points | undefined {
  const row = BOOST_THROTTLE[vehicleId];
  if (!row || returns) return row?.returning;
  const share = Math.min(1, Math.max(0, (kg - row.light.kg) / (row.heavy.kg - row.light.kg)));
  return row.light.points.map(([t, a], i) => [Math.round((t + share * (row.heavy.points[i][0] - t)) * 100) / 100, a]);
}

/**
 * The throttle the second stage flies to its first cut-off, [s from lift-off, share of its thrust], where its flights show it: all of it with a payload of
 * `light` kg or less, `points` with one of `heavy` kg or more, and between them for one between. Falcon 9's is worked out as `BOOST_THROTTLE` is. On each of
 * 25 Starlink flights the thrust falls from T+445 s to about 91 % at T+489 s, holds there to T+501 s and falls on to 87 % at T+513 s, seconds before the cut-off; two
 * Cygnus flights with 10.2 and 10.5 t do the same, and on six with 3.8 to 7 t it stays full to the last seconds (S20-LV §20, §23).
 */
export const UPPER_THROTTLE: Readonly<Record<string, { light: number; heavy: number; points: Points }>> = {
  falcon9: { light: 7e3, heavy: 10.2e3, points: [[445, 1], [489, 0.91], [501, 0.905], [513, 0.87]] },
};
/** The second stage's throttle points for a payload of `kg`; none for one that flies at full thrust. */
export function upperThrottleFor(vehicleId: string, kg: number): Points | undefined {
  const row = UPPER_THROTTLE[vehicleId];
  if (!row || kg <= row.light) return undefined;
  const share = Math.min(1, (kg - row.light) / (row.heavy - row.light));
  return row.points.map(([t, a]) => [t, Math.round((1 - share * (1 - a)) * 1e4) / 1e4]);
}

/** How a flight with one kind of payload is flown where its webcasts differ from the vehicle's other flights: each figure takes the place of the table's named beside it. */
export interface PayloadPractice {
  /** `BOOST_THROTTLE` */
  throttle: Points;
  /** `BOOST_PATH`'s height, m, with no way back to land and, where such flights were seen, with one: a flight back without it keeps the vehicle's own figures */
  altitude: number;
  returnAltitude?: number;
  /** `BOOST_MAX_ACCEL`, m/s² */
  maxAccel?: number;
  /** `RECOVERY_LEFT`, and the share left for the way back to land (else the vehicle's `returnReserve`) */
  shipLeft?: number;
  returnLeft?: number;
  /** `UPPER_THROTTLE` */
  upper?: Points;
  /** `LOW_INSERTION`: where the first of two burns ends, m */
  lowInsertion?: number;
}
/**
 * Falcon 9 with a GPS III satellite (`navigation`) throttles down for the speed of sound 6 s longer than with other light payloads, flies 2 km lower and keeps more
 * for the way back. With Crew Dragon the bucket lasts to T+70 s, the first stage holds 3.2 g and the second gives about 97 % of its thrust. Two flights of the first
 * kind and three of the second, one of them to a drone ship (S20-LV §23). A crew is left at 190 to 210 km, so on the way to a higher circle it is taken there first.
 */
export const PAYLOAD_PRACTICE: Readonly<Record<string, Partial<Record<SatelliteKind, PayloadPractice>>>> = {
  falcon9: {
    navigation: { throttle: [[39, 1], [41.5, 0.74], [62, 0.74], [65, 0.935], [100, 0.94], [110, 0.955]], altitude: 35.8e3, shipLeft: 0.087 },
    crewDragon: { throttle: [[38.5, 1], [41, 0.74], [68, 0.74], [72, 0.935]], altitude: 38e3, returnAltitude: 38.8e3, maxAccel: 31.5, returnLeft: 0.12, upper: [[150, 0.97], [445, 0.97], [490, 0.92], [520, 0.865]], lowInsertion: 200e3 },
  },
};
/** The figures of one kind of payload on a vehicle; `returns`: the booster flies back to land. */
export function payloadPractice(vehicleId: string, kind: SatelliteKind, returns: boolean): PayloadPractice | undefined {
  const row = PAYLOAD_PRACTICE[vehicleId]?.[kind];
  return returns && row?.returnAltitude === undefined ? undefined : row;
}

/**
 * The share of its first stage's load a flight still has at the cut-off, for the way back down, where the flights show it: the cut-off comes when the model,
 * on their throttle, has this much left. Falcon 9's flights to a drone ship cut off at T+144 to 150 s, the light payloads last. Those back to land, at T+133 to
 * 136 s, keep the vehicle's own `returnReserve`.
 */
export const RECOVERY_LEFT: Readonly<Record<string, { ship: number }>> = {
  falcon9: { ship: 0.076 },
};

/**
 * The thrust per mass at which a first stage throttles down, m/s², where its flights show it: Falcon 9's hold 3.8 g over their last 10 s or so, whatever
 * they carry. The vehicle's own `maxAccel` is the limit its user's guide gives for a payload.
 */
export const BOOST_MAX_ACCEL: Readonly<Record<string, { accel: number }>> = {
  falcon9: { accel: 37.2 },
};

/**
 * How far above the airflow a first stage flies its nose once the air is thin, deg, and the dynamic pressure, Pa, below which it does. Falcon 9's flights turn over more slowly than
 * gravity alone would have them from T+90 s to the cut-off (10 deg against 14 from T+90 to T+120 s): the angle is the one with which the model, on
 * `BOOST_THROTTLE`, keeps to their heights through the second stage's burn as well.
 */
export const NOSE_UP: Readonly<Record<string, { deg: number; belowQ: number }>> = {
  falcon9: { deg: 4, belowQ: 12e3 },
};

/**
 * Vehicles whose design stores the turn of its nominal flight and flies it (`AscentDesign.turnPitch`). Falcon 9 starts its turn slowly, so that a gravity turn left
 * free drifts far in other air than the one searched in: of 12 dispersed flights 1 was lost (S20-LV §19).
 */
export const STORED_TURN: readonly string[] = ['falcon9'];

/** Where the first of the two burns of a flight to a low circle ends, m, the highest first: a payload it cannot take so high, or heavier than `heaviest` (kg, height by height), goes to the next. A target lower than `lowTarget.below` has its own. One below `straightBelow` is reached in one burn (the ships to the station: 200 and 252 km at their cut-off). Others go to the plan's own low orbit. */
export const LOW_INSERTION: Readonly<Record<string, { altitudes: readonly number[]; heaviest?: readonly number[]; lowTarget?: { below: number; altitude: number }; straightBelow?: number }>> = {
  vegac: { altitudes: [276e3, 231e3], heaviest: [1800] },
  falcon9: { altitudes: [160e3], ...LOW_TARGET.falcon9 },
};

/** Where each table's rows come from. Nothing in the app reads it, so the build leaves it out; `tests/ascent-design.test.ts` checks that every row has one. */
export const INSERTION_SOURCES = {
  TWO_BURN_INSERTION: {
    falcon9: 'SpaceX, Falcon User’s Guide (May 2025), §3.1: two-burn profiles optimize performance, direct ones shorten the mission',
    falconheavy: 'SpaceX, Falcon User’s Guide (May 2025), §3.1: two-burn profiles optimize performance, direct ones shorten the mission',
    ariane64: 'Arianespace, Ariane 6 User’s Manual, issue 2 (March 2021), §2.3.2: an ellipse with its apogee at the target, then a burn to circularize',
    vegac: 'Avio, Vega C User’s Manual, issue 1, §2.3.1: two AVUM+ boosts for a typical SSO or LEO mission, with a coast between them',
    electron: 'Rocket Lab, Electron Payload User Guide 7.0, p. 15: a low elliptical orbit, then the kick stage circularizes',
  },
  ONE_BURN_FIRST: {
    falcon9: 'SpaceX press kits of SAOCOM 1B, PAZ and RADARSAT Constellation; NASA, PACE key milestones (Feb. 2024); Spaceflight101, Formosat-5 (Aug. 2017): direct delivery whenever possible. Share: SpaceX, Falcon User’s Guide (May 2025), Table 2-1, Merlin Vacuum 220 500 to 140 679 lbf. Time: flightreplay.org, webcast telemetry of CSG-3 and NAOS',
  },
  TRANSFER_PARKING: {
    falcon9: 'webcast telemetry of Es’hail 2: level near 165 km at the local circular speed after the first cut-off (S20-LV §3), 160 km above the equatorial radius the app counts from (§18)',
    falconheavy: 'SpaceX, Falcon User’s Guide (May 2025), §2.2: the second stage is Falcon 9’s, so the parking orbit of Es’hail 2 above',
    h2a202: 'JAXA, launch plans of H-IIA F31 and F34: 7.7 km/s at 271 and 292 km at the first cut-off',
    h3: 'JAXA, launch plan of H3 F9: 7.5 km/s at 452 km at the first cut-off',
  },
  ELLIPSE_IN_ONE_BURN: {
    pslvxl: 'ISRO, brochures of PSLV-C39 (284 × 20 650 km) and PSLV-C59 (600 × 60 530 km): PS4 lit once, 105 to 220 s after PS3 burnt out, and cut off at 455 and 1 005 km',
  },
  BOOST_PATH: {
    falcon9: 'webcast overlays of 2025 and 2026 as read by flightreplay (github.com/egnaro9/flight-replay, e882d3a5): at T+117 s, 37.1 to 38.0 km on 33 flights to a drone ship with 3.8 to 17 t and 43.4 km on those back to the launch site, the height on the overlay read 5.4 s late (S20-LV §18)',
    h2a202: 'JAXA, launch plans of H-IIA F30, F31, F34, F36 and F37: 53 to 56 km at SRB-A separation, T+108 s, with 2.4 to 4.0 t to 250 to 800 km',
    h3: 'JAXA, launch plans of H3 TF2, F3, F8 and F9: 43 to 44 km at SRB-3 separation, T+116 s, with 2.7 to 4.9 t',
    vegac: 'Arianespace, launch kits of VV26, VV27 and VV28: 63 km at P120C separation, T+143 to 149 s, with 1.2 to 1.9 t',
    ariane64: 'Arianespace, launch kits of VA267 and VA268: 87 and 86 km at booster separation, T+145 and 143 s',
    pslvxl: 'ISRO, brochures: 68 to 69 km at PS1 separation, T+108 to 111 s, on PSLV-C40, C52, C54 and C61 to low circles; 56 to 58 km on C39, C57 and C59 to high ellipses',
  },
  CORE_LEFT: {
    h3: 'JAXA, launch plans of H3 TF2, F3, F8 and F9 (cut-off at T+298, 303, 299 and 299 s); “at most 224.5 t” of propellant (F9)',
  },
  BOOST_THROTTLE: {
    falcon9: 'webcast overlays of 42 flights of 2025 and 2026 (flightreplay, first stage, once a second)',
  },
  PAYLOAD_PRACTICE: {
    falcon9: 'webcast overlays (flightreplay) of GPS III SV09 and SV10, and of Crew-10, Crew-12 and Fram2, 2025 and 2026',
  },
  UPPER_THROTTLE: {
    falcon9: 'webcast overlays of 32 flights of 2025 and 2026 (flightreplay, second stage, once a second)',
  },
  BOOST_MAX_ACCEL: {
    falcon9: 'webcast overlays of 42 flights of 2025 and 2026 (flightreplay): 37 to 38 m/s² from T+132 s to the cut-off, with 2.2 to 17.5 t',
  },
  RECOVERY_LEFT: {
    falcon9: 'webcast overlays of 42 flights of 2025 and 2026 (flightreplay): their first cut-off, read 3 s late, on the throttle above',
  },
  NOSE_UP: {
    falcon9: 'fitted to 44 of the webcast overlays of 2025 and 2026 (flightreplay)',
  },
  LOW_INSERTION: {
    vegac: 'Arianespace, launch kits of VV26 and VV27 (276 km at Zefiro 9 separation, 1.2 and 1.7 t) and VV28 (231 km, 1.9 t)',
    falcon9: 'webcast overlays of 2025 and 2026 (flightreplay): level at the first cut-off at 150 to 161 km above the equatorial radius, from which the app counts, for circles of 450 to 900 km (Amazon, BlueBird, Globalstar, CHORUS), at 131 to 135 km for Starlink’s of about 290 km; 175 km on OneWeb 21. The overlay counts from the ground below, 3 to 8 km more there (S20-LV §18)',
  },
} as const satisfies Readonly<Record<string, Readonly<Record<string, string>>>>;
