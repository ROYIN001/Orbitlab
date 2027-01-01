import type { SatelliteKind } from '../types';
import { LOW_TARGET } from './insertion-heights';
export { OWN_LOW_INSERTION, parkingCutoff } from './insertion-heights';

/**
 * The launch vehicles whose operators give two burns as the way into a low circular orbit: up to an ellipse that only
 * touches the target's height, a coast, and a burn there (plan S20-LV, §2 step 5). `planMission` picks the low orbit: for a
 * vehicle whose last stage must do more of the climb (Electron, Vega-C) the first burn ends near 200 km (190 on most of Electron's designed ascents, higher on some: `LOW_INSERTION`). The others go straight in: MHI draws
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
 * (`returnAltitude`). Electron's flights with 150 kg climb higher than its light ones: `byPayload` is the height, m, by payload, kg. Above 225 kg no flight was
 * read, and the height is a choice (S20-LV §25): lower leaves the kick stage more propellant, and lets the nose fall and rise further at the staging. Not in it: Falcon Heavy, for which no two flights with heights were found.
 */
export const BOOST_PATH: Readonly<Record<string, { t: number; altitude: number; transferAltitude?: number; returnAltitude?: number; byPayload?: Points }>> = {
  falcon9: { t: 117, altitude: 37.7e3, returnAltitude: 43.4e3 },
  h2a202: { t: 108, altitude: 54.5e3 },
  h3: { t: 116, altitude: 43e3 },
  vegac: { t: 145, altitude: 63e3 },
  ariane64: { t: 143, altitude: 86e3 },
  pslvxl: { t: 109, altitude: 69e3, transferAltitude: 57e3 },
  electron: { t: 140, altitude: 60e3, byPayload: [[100, 60e3], [150, 62e3], [225, 62e3], [300, 58.5e3], [310, 57e3]] },
};

/**
 * The share of the first stage's load still in it at the published cut-off. The app's H3 core burns its largest load to T+315 to 321 s at the published thrust
 * and Isp, where the plans of four flights cut it off at T+298 to 303 s, at a speed the model has at that time. Electron's first stage gains the same ideal speed on every
 * flight read off its webcasts, 3 568 m/s (44 m/s either way over 16 flights with 11 to 224 kg), which leaves about 5 % of the app's load. A payload that does not reach its orbit with
 * `share` left, or with too little to spare, goes to the next of `less`: a hundredth of the load is worth some 70 m/s. So does one that its second stage does not
 * put into the insertion orbit by itself, where the last stage is a `kickStage`: its engine lifts a satellite from there, and on no flight ended the climb.
 */
export const CORE_LEFT: Readonly<Record<string, { share: number; less?: readonly number[]; kickStage?: true }>> = {
  h3: { share: 0.051 },
  electron: { share: 0.05, less: [0.04, 0.03, 0.02, 0.01, 0], kickStage: true },
};

type Points = readonly (readonly [number, number])[];
type ThrottleRow = { kg: number; points: Points };
/**
 * The throttle a first stage flies, [s from lift-off, share of its thrust], where its flights show it, for a `light` payload and a `heavy` one (kg) and
 * between them for one between. Falcon 9's is worked out from the speed on the overlay: the thrust the vehicle's published masses need at each second to gain
 * what 42 flights gain. All of them fly the published full thrust, then about three quarters of it through the speed of sound, 93.5 % after it, and 95.5 % from
 * T+110 s (94.5 and 96.5 % on the heavier second stage flown until 2026-12-29). The payload moves only the bucket: it comes later, and is shorter, the heavier the payload is. The overlay's speed is read as 3 s late (S20-LV §18).
 * Electron's is worked out from the speed on its own overlay. It leaves the pad on three quarters of its nine engines' rated thrust. With 150 kg and more it holds 80 % through
 * the speed of sound and cuts off at T+145 s, as Rocket Lab's press kits plan it; light payloads fly one of several programmes, slower on average and longer, and which one
 * no document says beforehand: their row is the middle of them. Both come down to 60 % before the cut-off.
 */
export const BOOST_THROTTLE: Readonly<Record<string, { points: Points } | { light: ThrottleRow; heavy: ThrottleRow; returning?: Points }>> = {
  falcon9: {
    light: { kg: 5e3, points: [[45, 1], [47.5, 0.74], [59, 0.74], [62.5, 0.935], [100, 0.94], [110, 0.955]] },
    heavy: { kg: 16.5e3, points: [[51, 1], [53.5, 0.74], [55.7, 0.74], [60, 0.935], [100, 0.94], [110, 0.955]] },
    returning: [[46, 1], [48.5, 0.74], [55.5, 0.75], [60, 0.935], [100, 0.94], [110, 0.955]],
  },
  electron: {
    light: { kg: 100, points: [[0, 0.77], [20, 0.765], [40, 0.755], [60, 0.745], [80, 0.745], [100, 0.74], [110, 0.725], [120, 0.705], [130, 0.665], [140, 0.62], [150, 0.58]] },
    heavy: { kg: 150, points: [[0, 0.77], [20, 0.77], [40, 0.78], [60, 0.79], [80, 0.795], [100, 0.78], [110, 0.755], [120, 0.72], [130, 0.67], [140, 0.625], [150, 0.58]] },
  },
};
/** The throttle points for a payload of `kg`; `returns`: the booster flies back to land. */
export function boostThrottleFor(vehicleId: string, kg: number, returns: boolean): Points | undefined {
  const row = BOOST_THROTTLE[vehicleId];
  if (!row) return undefined;
  if ('points' in row) return row.points;
  if (returns && row.returning) return row.returning;
  const share = Math.min(1, Math.max(0, (kg - row.light.kg) / (row.heavy.kg - row.light.kg)));
  const between = (a: number, b: number, digits: number): number => Math.round((a + share * (b - a)) * digits) / digits;
  return row.light.points.map(([t, level], i) => [between(t, row.heavy.points[i][0], 100), between(level, row.heavy.points[i][1], 1e4)]);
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
 * Vehicles whose design stores the turn of its nominal flight and flies it (`AscentDesign.turnPitch`). Both start their turn slowly, so that a gravity turn left
 * free drifts far in other air than the one searched in: of 12 dispersed flights Falcon 9 lost 1 and Electron 4 (S20-LV §19).
 */
export const STORED_TURN: readonly string[] = ['falcon9', 'electron'];

/**
 * Where the first of the two burns of a flight to a low circle ends, m, the highest first: a payload it cannot take so high, or heavier than `heaviest` (kg, height by height), goes to the next. A target lower than `lowTarget.below` has its own. One below `straightBelow` is reached in one burn (the ships to the station: 200 and 252 km at their cut-off; on Electron, any that the plan's 200 km orbit reaches); so is a circle to whose plane the last stage has to turn by more than `straightWhereTurned.deg`, which takes what it has, on a steeper first-stage path of its own (`path`, m, at `BOOST_PATH`'s time). Others go to the plan's own low orbit.
 * `higher`: the circles from `from`, m, up (in planes of `inclination`, deg) to which the flights end that burn higher. `altitude`, `path` (the first stage's height, m, at `BOOST_PATH`'s time) and `boostAs` (the payload, kg, whose throttle it flies) are a fit to those flights, a compromise between their heights, their speeds and a steady nose. A payload that cannot pay for it goes the ordinary way.
 */
export const LOW_INSERTION: Readonly<Record<string, { altitudes: readonly number[]; heaviest?: readonly number[]; lowTarget?: { below: number; altitude: number }; straightBelow?: number; straightWhereTurned?: { deg: number; path: number }; higher?: readonly { from: number; inclination?: readonly [number, number]; altitude: number; path: number; boostAs?: number }[] }>> = {
  vegac: { altitudes: [276e3, 231e3], heaviest: [1800] },
  falcon9: { altitudes: [160e3], ...LOW_TARGET.falcon9 },
  electron: { altitudes: [190e3], straightBelow: 200e3, straightWhereTurned: { deg: 5, path: 71e3 }, higher: [{ from: 700e3, altitude: 285e3, path: 69e3, boostAs: 150 }, { from: 510e3, inclination: [39.5, 42.5], altitude: 250e3, path: 62e3 }] },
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
    electron: 'Rocket Lab’s webcast overlays, read by eye (docs/VALIDATION.md §3): at T+140 s 50 to 67 km, 58 in the middle, on 39 flights of 2020 to 2026 with 15 to 120 kg, the first of them nearest over the whole climb on 59 to 60; 61 to 64 km on five with 150 kg, nearest on 62; 54, 60 and 61 km with 138, 165 and 224 kg (F83, F40, F34); 71 km on the two that climb straight to 550 km, with 11 kg, F36 and F37 (`LOW_INSERTION`). Above 224 kg a choice, not a reading: at 300 kg to 180 × 500 km the model has 57 m/s left and a nose that swings by 6.9° on 57 km, 42 m/s and 5.5° on 58.5, and is not always taken there on 60 to 62',
  },
  CORE_LEFT: {
    h3: 'JAXA, launch plans of H3 TF2, F3, F8 and F9 (cut-off at T+298, 303, 299 and 299 s); “at most 224.5 t” of propellant (F9)',
    electron: 'worked out from the same webcast overlays as `BOOST_THROTTLE`',
  },
  BOOST_THROTTLE: {
    falcon9: 'webcast overlays of 42 flights of 2025 and 2026 (flightreplay, first stage, once a second)',
    electron: 'Rocket Lab’s webcast overlays of 30 flights of 2020 to 2026, a still every 10 or 20 s (docs/VALIDATION.md §3)',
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
    electron: 'Rocket Lab’s webcast overlays (docs/VALIDATION.md §3): the second stage’s burn ends 203 to 210 km over the ground on 13 of the 15 flights to 500 to 650 km in near-polar planes (96 to 98°) that show it (223 km on F44 and F48), where the model’s ends at 214 with 200 km above the equatorial radius, from which the app counts, and at 204 with 190; at 550 km, their own height, on F36 and F37, whose kick stage turned the plane by 6.6°, and not on F94, F96, F97 and F101, with 1.1 to 1.4° to turn. `higher`: 310 and 334 km on the two read flights to 750 and 1 200 km (F31, F18; 67 and 65 km at T+140 s), where the fit ends at 299 and passes 69; 229 to 331 km, 266 in the middle, on ten to 550 to 575 km in planes of 40.5 to 42° (56 to 63 km at T+140 s), where the fit ends at 260 and passes 62. Nine of the ten are at 42°; the one at 40.5°, F33, from Wallops, is the 331 km. Three to 430 and 470 km in the planes of 42° end at 190 to 212 km, and seven to 543 to 575 km in planes of 38 and of 43 to 50° at 185 to 220. F39 (99.45°), which went to 575 km and then to 1 000, ended it at 229 and flies the ordinary way. Rocket Lab gives no reason',
  },
} as const satisfies Readonly<Record<string, Readonly<Record<string, string>>>>;
