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
 * The height at which that first burn ends, m, where it is not the target's own perigee: the orbit then rises to the
 * target's perigee, where the second burn is made. Webcast telemetry of Es’hail 2 and Telstar 19 VANTAGE: level at 164 to 165 km at the cut-off of
 * both, and at 183 and 251 km a third of an orbit later, for perigees of about 185 and 244 km.
 */
export const PARKING_PERIGEE: Readonly<Record<string, number>> = { falcon9: 165e3, falconheavy: 165e3 };
