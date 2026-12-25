/**
 * The launch vehicles whose operators give two burns as the way into a low circular orbit: up to an ellipse that only
 * touches the target's height, a coast, and a burn there (plan S20-LV, §2 step 5). `planMission` picks the low orbit: for a
 * vehicle whose last stage must do more of the climb (Electron, Vega-C) it is a circle near 200 km, not the ellipse. The others go straight in: MHI draws
 * H-IIA's low-orbit capability for "1 burn mode", and the H3 and PSLV flights of S20-LV §3 had one cut-off, at the target.
 */
export const TWO_BURN_INSERTION: Readonly<Record<string, string>> = {
  falcon9: 'SpaceX, Falcon User’s Guide (May 2025), §3.1: two-burn profiles optimize performance, direct ones shorten the mission',
  falconheavy: 'SpaceX, Falcon User’s Guide (May 2025), §3.1: two-burn profiles optimize performance, direct ones shorten the mission',
  ariane64: 'Arianespace, Ariane 6 User’s Manual, issue 2 (March 2021), §2.3.2: an ellipse with its apogee at the target, then a burn to circularize',
  vegac: 'Avio, Vega C User’s Manual, issue 1, §2.3.1: two AVUM+ boosts for a typical SSO or LEO mission, with a coast between them',
  electron: 'Rocket Lab, Electron Payload User Guide 7.0, p. 15: a low elliptical orbit, then the kick stage circularizes',
};

/**
 * The launch vehicles whose last stage, with thrust and propellant to spare for a light payload, takes it to a low
 * circular orbit in one long burn, throttled, on a steep climb: no second start to depend on, and a shorter mission. Only while a
 * reserve is left (`ONE_BURN_RESERVE`); a heavier payload takes the two burns above. Webcast and press-kit times, burn by
 * burn: one of 461 to 470 s for SAOCOM 1A and 1B (3.1 t, 620 km) and PACE (1.7 t, 677 km), of 378 s for PAZ (514 km), of 398 s
 * for Formosat-5 (0.5 t, 720 km); two for the RADARSAT Constellation (4.3 t, 600 km) and Iridium NEXT (9.6 t, 625 km), but also for
 * COSMO-SkyMed CSG-2 (2.2 t, 620 km), which no rule of payload and height explains. Not in it: Falcon Heavy, no flight of which
 * went to such an orbit.
 */
export const ONE_BURN_FIRST: Readonly<Record<string, string>> = {
  falcon9: 'SpaceX press kits of SAOCOM 1B, PAZ and RADARSAT Constellation; NASA, PACE key milestones (Feb. 2024); Spaceflight101, Formosat-5 (Aug. 2017): direct delivery whenever possible',
};
/** What a single burn must leave in the last stage, a share of its load: its own way back down and a flight performance reserve. */
export const ONE_BURN_RESERVE = 0.01;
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

/**
 * The launch vehicles whose first upper-stage burn, on a flight to a high transfer, ends on a near-circular parking orbit; the
 * second burn, at a node, does the rest. Not in it: PSLV, whose fourth stage goes straight into the transfer, and Ariane 64, for which no
 * height or speed at a first cut-off was found.
 */
export const TRANSFER_PARKING: Readonly<Record<string, string>> = {
  falcon9: 'webcast telemetry of Es’hail 2: level near 165 km at the local circular speed after the first cut-off (S20-LV §3)',
  falconheavy: 'the upper stage is Falcon 9’s',
  h2a202: 'JAXA, launch plans of H-IIA F31 and F34: 7.7 km/s at 271 and 292 km at the first cut-off',
  h3: 'JAXA, launch plan of H3 F9: 7.5 km/s at 452 km at the first cut-off',
};
/**
 * The height at which that first burn ends, where it is not the target's own perigee: the orbit runs from there to the target's perigee,
 * where the second burn is made. Falcon's cut-off is low and the orbit rises: Es’hail 2 and Telstar 19 VANTAGE were level at 164 to 165 km, for
 * perigees of about 185 and 244 km (webcast telemetry). The Japanese vehicles' is high and the orbit falls, m above the perigee: H-IIA F31 21 km and
 * F34 42 km, H3 F9 82 km and F8 76 km (JAXA's launch plans, first cut-off against the perigee of the transfer).
 */
const PARKING_CUTOFF: Readonly<Record<string, { altitude: number } | { above: number }>> = {
  falcon9: { altitude: 165e3 },
  falconheavy: { altitude: 165e3 },
  h2a202: { above: 30e3 },
  h3: { above: 79e3 },
};
export function parkingCutoff(vehicleId: string, perigee: number): number {
  const rule = PARKING_CUTOFF[vehicleId];
  return !rule ? perigee : 'above' in rule ? perigee + rule.above : Math.min(perigee, rule.altitude);
}

/** The launch vehicles whose last stage takes a high ellipse in one burn of its whole load, after a coast: it ends past the perigee, still climbing. */
export const ELLIPSE_IN_ONE_BURN: Readonly<Record<string, string>> = {
  pslvxl: 'ISRO, brochures of PSLV-C39 (284 × 20 650 km) and PSLV-C59 (600 × 60 530 km): PS4 lit once, 105 to 220 s after PS3 burnt out, and cut off at 455 and 1 005 km',
};

/**
 * The path these launch vehicles leave the atmosphere on. Their published flights pass one height at one time whatever they carry and wherever they go
 * (`altitude`, m, at `t` s), so a light payload does not climb steeper there, as the most mass left in orbit would have it. A flight into a high ellipse
 * has a lower path of its own on PSLV (`transferAltitude`), and one whose booster flies back to the launch site a steeper one on Falcon 9
 * (`returnAltitude`). Not in it: Falcon Heavy and Electron, for which no two flights with heights were found.
 */
export const BOOST_PATH: Readonly<Record<string, { t: number; altitude: number; transferAltitude?: number; returnAltitude?: number; source: string }>> = {
  falcon9: { t: 117, altitude: 36.3e3, returnAltitude: 41.9e3,
    source: 'webcast overlays of 2025 and 2026 as read by flightreplay (github.com/egnaro9/flight-replay, e882d3a5): 33 to 40 km at T+120 s of the overlay’s clock, 3 s behind lift-off’s (`BOOST_THROTTLE`), on 33 flights to a drone ship with 3.8 to 17 t, 40 to 44 km on 18 back to the launch site' },
  h2a202: { t: 108, altitude: 54.5e3, source: 'JAXA, launch plans of H-IIA F30, F31, F34, F36 and F37: 53 to 56 km at SRB-A separation, T+108 s, with 2.4 to 4.0 t to 250 to 800 km' },
  h3: { t: 116, altitude: 43e3, source: 'JAXA, launch plans of H3 TF2, F3, F8 and F9: 43 to 44 km at SRB-3 separation, T+116 s, with 2.7 to 4.9 t' },
  vegac: { t: 145, altitude: 63e3, source: 'Arianespace, launch kits of VV26, VV27 and VV28: 63 km at P120C separation, T+143 to 149 s, with 1.2 to 1.9 t' },
  ariane64: { t: 143, altitude: 86e3, source: 'Arianespace, launch kits of VA267 and VA268: 87 and 86 km at booster separation, T+145 and 143 s' },
  pslvxl: { t: 109, altitude: 69e3, transferAltitude: 57e3,
    source: 'ISRO, brochures: 68 to 69 km at PS1 separation, T+108 to 111 s, on PSLV-C40, C52, C54 and C61 to low circles; 56 to 58 km on C39, C57 and C59 to high ellipses' },
};

/**
 * The share of the first stage's load still in it at the published cut-off. The app's H3 core burns its largest load to T+315 to 321 s at the published thrust
 * and Isp, where the plans of four flights cut it off at T+298 to 303 s, at a speed the model has at that time.
 */
export const CORE_LEFT: Readonly<Record<string, { share: number; source: string }>> = {
  h3: { share: 0.051, source: 'JAXA, launch plans of H3 TF2, F3, F8 and F9 (cut-off at T+298, 303, 299 and 299 s); “at most 224.5 t” of propellant (F9)' },
};

/**
 * The throttle a first stage flies, [s from lift-off, share of its thrust], where its flights show it. Falcon 9's is worked out from the speed and height of
 * the overlay: the thrust the vehicle's published masses need at each second to gain what the flights gain. It is the published full thrust to T+46 s,
 * 78 % through the speed of sound, and 94 % after it. The overlay shows the first motion 3 s after its clock's zero on every flight, and the
 * full thrust from there on: its times are read as 3 s late.
 */
export const BOOST_THROTTLE: Readonly<Record<string, { points: readonly (readonly [number, number])[]; source: string }>> = {
  falcon9: { points: [[46, 1], [50, 0.78], [55, 0.78], [61, 0.94]], source: 'webcast overlays of 53 flights of 2025 and 2026 (flightreplay, first 200 s, once a second)' },
};

/**
 * How far above the airflow a first stage flies its nose once the air is thin, deg, and the dynamic pressure, Pa, below which it does. Falcon 9's flights turn over more slowly than
 * gravity alone would have them from T+90 s to the cut-off (10 deg against 14 from T+90 to T+120 s): the angle is the one with which the model keeps to
 * their heights through the second stage's burn as well.
 */
export const NOSE_UP: Readonly<Record<string, { deg: number; belowQ: number; source: string }>> = {
  falcon9: { deg: 8, belowQ: 12e3, source: 'fitted to eight of the webcast overlays of 2025 and 2026 (flightreplay)' },
};

/** Where the first of the two burns of a flight to a low circle ends, m, the highest first: a payload it cannot take so high, or heavier than `heaviest` (kg, height by height), goes to the next. A target lower than `lowTarget.below` has its own. One below `straightBelow` is reached in one burn (the ships to the station: 200 and 252 km at their cut-off). Others go to the plan's own low orbit. */
export const LOW_INSERTION: Readonly<Record<string, { altitudes: readonly number[]; heaviest?: readonly number[]; lowTarget?: { below: number; altitude: number }; straightBelow?: number; source: string }>> = {
  vegac: { altitudes: [276e3, 231e3], heaviest: [1800], source: 'Arianespace, launch kits of VV26 and VV27 (276 km at Zefiro 9 separation, 1.2 and 1.7 t) and VV28 (231 km, 1.9 t)' },
  falcon9: { altitudes: [165e3], lowTarget: { below: 300e3, altitude: 140e3 }, straightBelow: 260e3,
    source: 'webcast overlays of 2025 and 2026 (flightreplay): level at 154 to 170 km at the first cut-off for circles of 450 to 900 km (Kuiper, BlueBird, Globalstar, CHORUS, Transporter), at 138 to 143 km for Starlink’s of about 290 km; 183 km on OneWeb 21 and on Iridium NEXT 3, 5 and 7' },
};

/**
 * The launch vehicles whose own guidance ends its first burn low too (`insertionAltitudeFor`, src/physics/mission.ts): at `parkingCutoff` on the way to an orbit
 * with both ends high, and not at the plan's 200 km, and at `LOW_INSERTION`'s lower height for a low circle, and not straight at it. `lowTargetFrom`: the lightest
 * payload, kg, that goes there: the lightest a flight shows (Starlink, 14.06 to 17.5 t). A stack with 5 t staged higher and swung its nose 7.5° on the way
 * down to it (0.3° straight in). Not in it: Vega-C, whose own guidance has not been compared so.
 */
export const OWN_LOW_INSERTION: Readonly<Record<string, { lowTargetFrom: number }>> = { falcon9: { lowTargetFrom: 14e3 } };
