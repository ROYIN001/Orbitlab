/**
 * Seven satellites that flew, as designs a student starts from (S20 Phase 5,
 * topic 5; docs/development/plan/S20-P5-satellite.md §5). They take the place
 * of the seven invented ones of D06 in the picker (`SATELLITE_TEMPLATES`,
 * src/data/satellite-templates.ts), which keeps those for what names them.
 *
 * Each is the satellite as its makers and operators publish it. A figure is
 * PUBLISHED, or WORKED OUT from published ones, and then `sources` says from
 * what; or it is an ESTIMATE, which the builder labels: a source gives only a
 * part of it, a range, or another source differs, or nobody publishes it and
 * it was chosen. `why` says which (`EstimateKind`) and `sources` holds the
 * reason, for every one of them, so none is bare; no text names a file of this
 * code, since students read them. Where no published load closes with the
 * published array, the LOAD is the estimate, never the array.
 *
 * A REASON IS HOW THE FIGURE CAME TO BE. The texts were written after the
 * numbers, so each was held against the history of this file: a figure that
 * came over from the teaching design of before says so (`EARLIER`), and what
 * another satellite has stands beside it "for comparison", not as its origin.
 *
 * THE ARRAY'S AREA is the panels', and its I_d and yearly loss are the parts'
 * (src/orbit/power.ts, `inherentDegradation` and `arrayLossPerYear`), so what
 * a template's array gives is a calculation to hold against what its makers
 * publish, which its `power.arrayArea` source quotes.
 *
 * A SHAPED BEAM. Navigation, communications and Earth-observation satellites
 * spread their beam over the Earth, and the designer's antenna is a round
 * dish. `comms.txAntennaD` is then the dish with the gain that the published
 * EIRP or gain gives (`dishFor`), not the antenna's own size.
 *
 * Units as the design stores them (src/design/satellite-spec.ts).
 * tests/flown-satellites.test.ts holds each to its sources.
 */
import type { EstimateKind, SatelliteTemplate } from '../design/satellite-spec';
import { arrayLossPerYear, inherentDegradation, LAID_PACKING, type ArrayOrbit } from '../orbit/power';
import { DIFFRACTION_WAVELENGTH, TX_DISH_EFFICIENCY, RX_DISH_EFFICIENCY } from '../design/satellite-link';
import { C_LIGHT, dishGain } from '../orbit/applications';
import { NAPA2 } from './napa2';
import { SOURCE, NEN_SOURCES, NEN_STATION, boxInertia } from './satellite-parts';

/** The dish whose gain is `gain` dBi at `frequency`, m (`dishGain` turned round), to three figures. */
const dishFor = (gain: number, frequency: number): number =>
  Number(((C_LIGHT / (Math.PI * frequency)) * Math.sqrt(10 ** (gain / 10) / TX_DISH_EFFICIENCY)).toPrecision(3));

/** The noise temperature of a station of `diameter` m with a published G/T, K, to three figures. */
const noiseFor = (diameter: number, frequency: number, gOverT: number): number =>
  Number((10 ** ((dishGain(diameter, frequency, RX_DISH_EFFICIENCY) - gOverT) / 10)).toPrecision(3));

// ─── the sources ────────────────────────────────────────────────────────────

const GOES = 'NOAA and NASA, GOES-R Series Data Book (2019, https://www.ospo.noaa.gov/resources/documents/GOES-RSeriesDataBook.pdf)';
const S2_ESA = 'ESA SP-1322/2, Sentinel-2 (2012, https://sentinels.copernicus.eu/documents/247904/349490/S2_SP-1322_2.pdf)';
const S2_SHEET = 'ESA, Sentinel-2 data sheet (https://esamultimedia.esa.int/docs/EarthObservation/SENTINEL-2_sheet_170125.pdf), p. 2';
const S2_2007 = 'Astrium, Sentinel-2 Industry Day (November 2007, https://esamultimedia.esa.int/docs/industry/Sentinel/Nov07/Sentinel-2-Industry-Day-Nov-07-Astrium-VGs.pdf)';
const S2_POD = 'Copernicus, Sentinel-2 properties for GPS POD (https://sentinels.copernicus.eu/documents/247904/3440951/Sentinel-2-properties-for-GPS-POD)';
const S2_MISSION = 'ESA, Sentinel-2 mission (https://sentiwiki.copernicus.eu/web/s2-mission)';
const S2_EOP = 'eoPortal, Copernicus: Sentinel-2 (https://www.eoportal.org/satellite-missions/copernicus-sentinel-2)';
const GAL_OHB = 'OHB System, Galileo FOC satellites (2019, https://www.ohb-system.de/files/images/mediathek/downloads/190603_OHB-System_Galileo_FOC-Satellites_2019-05.pdf)';
const GAL_ESPC = 'E3S Web of Conferences, European Space Power Conference 2016, paper 13005 on the battery of Galileo FOC (https://www.e3s-conferences.org/articles/e3sconf/pdf/2017/04/e3sconf_espc2017_13005.pdf)';
const GAL_EOP = 'eoPortal, Galileo FOC (https://www.eoportal.org/satellite-missions/galileo-foc)';
const GAL_META = 'EUSPA, Galileo satellite metadata (https://www.gsc-europa.eu/support-to-developers/galileo-satellite-metadata)';
const SMAP_JPL = 'JPL DESCANSO, SMAP telecommunications (2017, https://descanso.jpl.nasa.gov/NEDSummary/SMAP_201703--RefUpdates-A--03.pdf)';
const SMAP_KIT = 'NASA, SMAP launch press kit (2015, https://www.jpl.nasa.gov/news/press_kits/smaplaunch.pdf)';
const TH8_MAKER = 'Orbital ATK, Thaicom 8 fact sheet (2014, https://sky-brokers.com/wp-content/uploads/2020/11/Datasheet-Thaicom-8-Satellite-built-by-OSC.pdf)';
const TH8_OPERATOR = 'Thaicom, Thaicom 8 data sheet (https://sky-brokers.com/wp-content/uploads/2020/11/Datasheet-Thaicom-8.pdf)';
const TH8_PRESS = 'Spaceflight Now, 27 May 2016 (https://spaceflightnow.com/2016/05/27/spacex-logs-successful-late-afternoon-launch-for-thaicom/)';
const TH8_CARRIER = 'LyngSat, Thaicom 8 (https://www.lyngsat.com/Thaicom-8.html, updated 29 December 2026)';
const TH8_DVB = 'ETSI EN 302 307-1, Table 13 (https://www.etsi.org/deliver/etsi_en/302300_302399/30230701/01.04.01_60/en_30230701v010401p.pdf)';
/** The design that Thaicom 8 took the place of, which was never on the site: two figures that nobody publishes stayed as they stood in it (the brief's §5.1). */
const TH8_BEFORE = 'the design of another communications satellite that this page was to have before this one';
const G2_BUS = 'Orbital on the bus (https://www.manualsdir.com/manuals/569835/orbital-geostar-2-bus.html';
const G2_HALL = 'D. Hall, AMOS 2011 (https://amostech.com/TechnicalPapers/2011/NROC/HALL.pdf), p. 1, on Galaxy 15, which has the same bus';
const G2_SES8 = 'SES-8, with the same bus, 24 channels and about 5 kW too (Orbital, https://sky-brokers.com/wp-content/uploads/2020/12/Datasheet-SES-8-Satellite-built-by-OSC.pdf, p. 2)';
const BT4 = 'IHI on its BT-4 engine (https://www.ihi.co.jp/ia/en/products/space/satprop/index.html)';
const T2_PBS = 'Thai PBS, THEOS-2 (2023, https://www.thaipbs.or.th/now/content/385)';
const T2_PBS_2 = 'Thai PBS, THEOS-2 (2024, https://www.thaipbs.or.th/now/content/1191)';
const T2_UN = 'United Nations register, A/AC.105/INF/462 (https://planet4589.org/space/un/docs/a.ac105.inf/inf462E.pdf), p. 2';
const T2_WMO = 'WMO OSCAR, THEOS-2 (https://space.oscar.wmo.int/satellites/view/theos_2_main)';
const T2_PERU = 'PeruSat-1, on the same kind of bus (eoPortal, https://www.eoportal.org/satellite-missions/perusat-1, Table 1)';
const PALO_RADIO = 'S. Palo et al. 2014, https://ntrs.nasa.gov/api/citations/20150000169/downloads/20150000169.pdf, Table 1';
const N2_PAPER = 'NAPA-2, 11th Nanosatellite Symposium (https://nanosat11th.itu.edu.tr/assets/papers/NAPA-2.pdf)';

/** The parts of I_d and of the yearly loss, in the words a tooltip has room for. */
const PANEL_HEAT = {
  leo: '70 °C on the panel in low orbit (the same report, p. 2-40)',
  high: '53 °C on the panel in geostationary orbit (JPL, Solar Cell Array Design Handbook, https://ntrs.nasa.gov/citations/19770007250, p. 8.5-4)',
};
const idSource = (packing: string, heat: string = PANEL_HEAT.leo): string =>
  `${packing}; glass, mismatch, measurement and wiring 0.908 from NASA CR-195029 (https://ntrs.nasa.gov/citations/19950018008, p. 2-38); ${heat}`;
/** A Sun-synchronous inclination on screen is J2's for the height (`syncOrbit`), which its maker's rounds or trims. */
const ssoSource = (published: string): string => `Worked out from the height, as the orbit turns with the Sun. Published: ${published}`;
const STARIN = 'S.R. Starin and J. Eterno, Attitude Determination and Control Systems, https://ntrs.nasa.gov/api/citations/20110007070/downloads/20110007070.pdf, Table 19-4';
/** The teaching design a figure was carried over from, unchanged (src/data/satellite-templates.ts, `EARLIER_TEMPLATES`). */
const EARLIER = 'this site\'s earlier teaching design of';
const MIN_ELEVATION = `Chosen: 10°, as in this site's earlier teaching designs. Nearer to the horizon hills, houses and a longer way through the air weaken the signal. For comparison, SMAP sends its data only from 10° up (${SMAP_JPL}, p. 53 of the file)`;
const DEFAULT_PACKING = 'Packing 0.74, the mean of four satellites\' (Galileo, SMAP, GOES-R, Sentinel-2)';
const LOSS = 'What radiation, ultraviolet and cycling take from triple-junction cells over this life in this orbit (cell makers\' data sheets; Landis and Bailey, https://ntrs.nasa.gov/citations/20030006444)';

// ─── the parts they share ───────────────────────────────────────────────────

/** The array rule's two figures for a satellite in `orbit` for `years`. */
const array = (orbit: ArrayOrbit, years: number, packing?: number, temperature?: number): { Id: number; degPerYear: number; batteryEff: number } =>
  ({ Id: inherentDegradation({ orbit, packing, temperature }), degPerYear: arrayLossPerYear(orbit, years), batteryEff: 0.9 });
const SHARED_SOURCES = {
  'bus.cr': SOURCE.cr, 'power.batteryEff': SOURCE.smad, 'power.degPerYear': LOSS,
  'bus.cd': `Not published. A usual value for a compact body in very thin air, where 2.0 to 2.5 is taken (${STARIN}). High orbits have no air to speak of, and there it changes nothing`,
  'comms.minElDeg': MIN_ELEVATION, 'comms.station': 'Chosen: Bangkok, near the students this page is for. It is not a station known to serve this satellite',
};
type Why = Record<string, EstimateKind>;
const SHARED_WHY: Why = { 'power.Id': 'rule', 'power.degPerYear': 'rule', 'bus.cd': 'typical', 'comms.minElDeg': 'chosen', 'comms.station': 'chosen' };
/** A template's estimates are the paths that say why they are ones. */
const estimated = (why: Why): Pick<SatelliteTemplate, 'why' | 'estimates'> => ({ why, estimates: Object.keys(why) });
/** NASA's station receives the satellites whose own is not published: its figures are its own, the pairing is ours. */
const NASA_STATION = 'The designer\'s receiving station, not one known to serve this satellite: ';
const STATION_SOURCES = Object.fromEntries(Object.entries(NEN_SOURCES).map(([path, source]) => [path, NASA_STATION + source]));
const STATION_WHY: Why = { 'comms.rxAntennaD': 'receiver', 'comms.rxNoiseK': 'receiver', 'comms.losses': 'receiver' };
/** The inertia of a uniform box (`boxInertia`), said of the mass and the edges it is worked out from. */
const boxSources = (of: string): Record<string, string> => {
  const text = `Not published. Worked out for a box of ${of}, with the mass spread evenly through it: m(b² + c²)/12 about each axis. The panels outside the body, which add to it, are not counted`;
  return { 'adcs.inertia.0': text, 'adcs.inertia.1': text, 'adcs.inertia.2': text };
};
const BOX_WHY: Why = { 'adcs.inertia.0': 'workedOut', 'adcs.inertia.1': 'workedOut', 'adcs.inertia.2': 'workedOut' };
const FIRESAT = 'FireSat, the example satellite of a textbook';
/** The two sizes that a disturbing torque takes: where each came from, and the textbook's own satellite beside it. */
const torqueSources = (dipole: string, cpOffset: string): Record<string, string> => ({
  'adcs.residualDipole': `Not published. ${dipole}. For comparison, ${FIRESAT}, has 1 A·m² (${STARIN})`,
  'adcs.cpOffset': `Not published. ${cpOffset}. For comparison, ${FIRESAT}, has 0.2 m (${STARIN})`,
});
const TORQUE_WHY: Why = { 'adcs.residualDipole': 'chosen', 'adcs.cpOffset': 'chosen' };
/** What a camera adds to the choices. */
const CAMERA_SOURCES = {
  'power.payloadInEclipse': 'Chosen: a camera needs daylight, so its load is taken off in the shadow. What it draws there is not published',
  'payload.wavelength': 'Chosen: 550 nm, green light, the middle of what the eye sees. The real camera has several colours, and the longer the wave the less detail the same mirror can tell apart',
};
const CAMERA_WHY: Why = { 'power.payloadInEclipse': 'chosen', 'payload.wavelength': 'chosen' };
const trackerOf = (satellite: string): string => `Not published. A regulator that tracks the cells' peak power is kept from ${EARLIER} ${satellite}. In a low orbit the cells come out of every shadow cold and then warm up, and such a regulator follows them`;
const NO_NODE = 'Left empty: an orbit along the equator does not cross it, so it has no node';
/** The geostationary ring is a definition, so its height and inclination are nobody's estimate. */
const RING = 'The geostationary ring: one turn in a sidereal day, 35,786 km over the equator';
const RING_SOURCES = { 'orbit.perigee': RING, 'orbit.apogee': RING, 'orbit.inclination': RING };

// ─── the satellites ─────────────────────────────────────────────────────────

const napaSize = { width: NAPA2.size[0], height: NAPA2.size[1], depth: NAPA2.size[2] };
/** kg: the builder's own paper. src/data/napa2.ts keeps GCAT's 10 kg for the re-entry it was read with. */
const NAPA2_LAUNCH_MASS = 7.6;
const rtafNapa2: SatelliteTemplate = {
  id: 'rtaf-napa2', group: 'thai', derivedFrom: null, kind: 'science', typicalOrbit: 'sso',
  // src/data/thai-satellites.ts: SpaceX's Transporter-2, 30 June 2021
  rocket: { name: 'Falcon 9 Block 5', vehicle: 'falcon9' },
  orbit: { perigee: 520e3, apogee: 540e3, inclination: 97.5, sso: true, ltan: 2.1 },
  design: {
    lifeYears: 3,
    bus: { dryMass: NAPA2_LAUNCH_MASS, size: napaSize, cd: 2.2, cr: 1.3 },
    power: { payloadW: 1.4, busW: 3.1, payloadInEclipse: false, arrayArea: 0.103, cellEff: 0.295, mount: 'zenith', regulation: 'PPT', batteryWh: 40, dod: 0.3, ...array('leo', 3) },
    propulsion: null,
    adcs: { mode: 'threeAxis', inertia: boxInertia(NAPA2_LAUNCH_MASS, napaSize), pointingDeg: 0.1, wheelH: 0.015, residualDipole: 0.02, cpOffset: 0.02 },
    comms: { txPowerW: 2, frequency: 2.25e9, txAntennaD: dishFor(6, 2.25e9), lineLoss: 0.5, dataRate: 4.3e6, requiredEbN0: 5.52, station: 'bangkok', minElDeg: 10, ...NEN_STATION },
    payload: { focalLength: 0.55, pixelPitch: 5.5e-6, pixels: 4096, aperture: 0.095, bits: 10, wavelength: DIFFRACTION_WAVELENGTH },
  },
  sources: {
    ...SHARED_SOURCES, ...STATION_SOURCES, ...boxSources('its published 7.6 kg and edges'), ...torqueSources(`0.02 A·m² is kept from ${EARLIER} NAPA-2`, `0.02 m is kept from ${EARLIER} NAPA-2`), ...CAMERA_SOURCES,
    lifeYears: `Not published in what was read. Three years are kept from ${EARLIER} NAPA-2. It stayed up for five, until 5 July 2026 (GCAT, https://planet4589.org/space/gcat/)`,
    'orbit.perigee': SOURCE.napa2Orbit, 'orbit.apogee': SOURCE.napa2Orbit, 'orbit.inclination': ssoSource(`97.5° (${SOURCE.napa2Orbit})`), 'orbit.sso': SOURCE.napa2Orbit,
    'orbit.ltan': 'Worked out from its element set of 25 July 2021 (CelesTrak, https://celestrak.org/NORAD/elements/gp-first.php?INTDES=2021-059): the node at 334.99° and the mean Sun at 123.5° put it at 02:06',
    'bus.dryMass': `${N2_PAPER}, p. 2: 7.6 kg. GCAT (https://planet4589.org/space/gcat/) has 10 kg`,
    'bus.size.width': SOURCE.napa2Size, 'bus.size.height': SOURCE.napa2Size, 'bus.size.depth': SOURCE.napa2Size,
    'power.arrayArea': `${N2_PAPER}, p. 2: 25 W at the most and 8.0 W on average. The area is the one whose cells give the 25 W with the Sun straight above them: larger than any one side of the body, so it stands for all its panels together. It was worked back from the 25 W, so it proves nothing that the page gives 25 W again`,
    'power.mount': `${N2_PAPER} does not say where the cells look. Looking straight up is taken because it makes 8 W on average from 25 W at the most, as the paper has`,
    'power.payloadW': `${N2_PAPER}, p. 2: 7.8 W used of 8.0 W made. The designer's regulator and battery lose more than that, so the load here is about the most its array carries on any day of the year`,
    'power.busW': `${N2_PAPER}, p. 2: 7.8 W used of 8.0 W made. The designer's regulator and battery lose more than that, so the load here is about the most its array carries on any day of the year`,
    'power.cellEff': SOURCE.cell, 'power.Id': idSource(DEFAULT_PACKING), 'power.dod': SOURCE.dodLeo, 'power.regulation': trackerOf('NAPA-2'),
    'power.batteryWh': `${N2_PAPER}, p. 2, names its power system, ISISPACE's modular one, and gives no size. 40 Wh are kept from ${EARLIER} NAPA-2. The longest shadow takes less than a tenth of them`,
    'adcs.mode': `${N2_PAPER}, p. 2: 3-axis control`, 'adcs.pointingDeg': `${N2_PAPER}, p. 14: better than 0.1°`,
    'adcs.wheelH': `${N2_PAPER}, p. 2, names reaction wheels by Astrofein and gives no size. 0.015 N·m·s is kept from ${EARLIER} NAPA-2. It is more than ten times what the torques on this page ask for`,
    'comms.txPowerW': `${N2_PAPER}, p. 2, names a high-rate S-band transmitter and gives no power. Chosen: 2 W; a radio built for small satellites sends with 1 W (${PALO_RADIO})`,
    'comms.frequency': `${N2_PAPER}, p. 2, says S band and gives no frequency. Taken in the part of it in which satellites send to the Earth, 2,200 to 2,290 MHz`,
    'comms.txAntennaD': 'Not published. This is the round dish of 6 dBi, about what one small flat antenna on the side of a satellite gives',
    'comms.lineLoss': `Not published. Taken near that of a radio built for small satellites, 0.4 dB (${PALO_RADIO})`,
    'comms.dataRate': `${N2_PAPER}, p. 2: 4.3 Mbit/s in S band`, 'comms.requiredEbN0': SOURCE.ebN0,
    'payload.pixels': `${N2_PAPER}, p. 11: 4,096 detectors across the track`, 'payload.aperture': `${N2_PAPER}, p. 3: 95 mm`,
    'payload.focalLength': `${N2_PAPER}, p. 3: 5 m from 500 km, which a focal length 100,000 times the pixel gives; the pixel is an estimate`,
    'payload.pixelPitch': `Not published in what was read. 5.5 µm is kept from ${EARLIER} NAPA-2. How fine the picture is depends on the pixel over the focal length, and the focal length here goes with this pixel to give the published 5 m`,
    'payload.bits': `Not published in what was read. 10 bits are kept from ${EARLIER} NAPA-2. For comparison, an ordinary photo has 8 and Sentinel-2 has 12`,
  },
  ...estimated({
    ...SHARED_WHY, ...STATION_WHY, ...BOX_WHY, ...TORQUE_WHY, ...CAMERA_WHY, lifeYears: 'chosen', 'bus.dryMass': 'workedOut',
    'power.payloadW': 'closes', 'power.busW': 'closes', 'power.arrayArea': 'workedOut', 'power.mount': 'chosen', 'power.cellEff': 'typical', 'power.dod': 'typical', 'power.regulation': 'chosen', 'power.batteryWh': 'chosen',
    'adcs.wheelH': 'chosen', 'comms.txPowerW': 'chosen', 'comms.frequency': 'typical', 'comms.txAntennaD': 'typical', 'comms.lineLoss': 'typical', 'comms.requiredEbN0': 'typical',
    'payload.focalLength': 'workedOut', 'payload.pixelPitch': 'chosen', 'payload.bits': 'chosen',
  }),
};

/** The earlier design took FireSat's own dipole, which stands beside it here as beside the others'. */
const THEOS2_DIPOLE = `1 A·m² is kept from ${EARLIER} THEOS-2, where it was taken from FireSat`;
const theosSize = { width: 1.2, height: 1.8, depth: 1.2 };
const gistdaTheos2: SatelliteTemplate = {
  id: 'gistda-theos2', group: 'thai', derivedFrom: null, kind: 'earthObs', typicalOrbit: 'sso',
  // src/data/thai-satellites.ts: flight VV23, 9 October 2023. The app has only the later Vega-C
  rocket: { name: 'Vega', successor: 'vegac' },
  orbit: { perigee: 621e3, apogee: 621e3, inclination: 97.9, sso: true, ltan: 22.25 },
  design: {
    lifeYears: 10,
    bus: { dryMass: 425, size: theosSize, cd: 2.2, cr: 1.3 },
    power: { payloadW: 150, busW: 250, payloadInEclipse: false, arrayArea: 3.5, cellEff: 0.295, mount: 'tracking', regulation: 'PPT', batteryWh: 1200, dod: 0.3, ...array('leo', 10) },
    propulsion: { thrust: 4, isp: 223, propellant: 30 },
    adcs: { mode: 'threeAxis', inertia: boxInertia(455, theosSize), pointingDeg: 0.05, wheelH: 12, residualDipole: 1, cpOffset: 0.1 },
    comms: { txPowerW: 20, frequency: 8.15e9, txAntennaD: 0.15, lineLoss: 1, dataRate: 620e6, requiredEbN0: 5.52, station: 'bangkok', minElDeg: 10, ...NEN_STATION },
    payload: { focalLength: 16.1, pixelPitch: 13e-6, pixels: 20_600, aperture: 0.5, bits: 12, wavelength: DIFFRACTION_WAVELENGTH },
  },
  sources: {
    ...SHARED_SOURCES, ...STATION_SOURCES, ...boxSources('its published 455 kg and edges'), ...CAMERA_SOURCES,
    ...torqueSources(THEOS2_DIPOLE, `0.1 m is kept from ${EARLIER} THEOS-2`),
    lifeYears: `${T2_PBS_2}: about ten years`,
    'orbit.perigee': T2_UN, 'orbit.apogee': T2_UN, 'orbit.inclination': ssoSource(`97.9° (${T2_UN})`), 'orbit.sso': T2_UN, 'orbit.ltan': `${T2_WMO}: 22:15 ascending`,
    'bus.dryMass': `${T2_PBS}: 425 kg for the satellite alone and about 455 kg with its fuel. eoPortal has 425 kg at launch, and another report 417 kg`,
    'propulsion.propellant': `${T2_PBS}: about 30 kg`,
    'bus.size.width': `${T2_PBS}: 1.2 × 1.2 × 1.8 m`, 'bus.size.height': `${T2_PBS}: 1.2 × 1.2 × 1.8 m`, 'bus.size.depth': `${T2_PBS}: 1.2 × 1.2 × 1.8 m`,
    'power.mount': `Following the Sun is assumed, as in ${EARLIER} THEOS-2. A catalogue calls the array fixed and unfolding (https://space.skyrocket.de/doc_sdat/theos-2.htm), and a satellite whose array is fixed can turn itself to the Sun, as THEOS does`,
    'power.payloadW': `Not published. 150 W is kept from ${EARLIER} THEOS-2. For comparison, ${T2_PERU}: its camera takes 90 W to keep its temperature and 90 W to take pictures`,
    'power.busW': `Not published. 250 W is kept from ${EARLIER} THEOS-2. For comparison, the bus of Sentinel-2, which weighs more than twice as much, has 660 W on this page`,
    'power.arrayArea': `No source gives it, and none gives the power of the array to hold it against. 3.5 m² is kept from ${EARLIER} THEOS-2, and it carries the two loads above to the end of the life with little to spare. The 800 and 840 W that can be found belong to the first THEOS (https://www.eoportal.org/satellite-missions/theos)`,
    'power.batteryWh': `Not published. 1,200 Wh are kept from ${EARLIER} THEOS-2. The longest shadow takes about 13 % of them, well inside the 30 % allowed`,
    'power.cellEff': SOURCE.cell, 'power.Id': idSource(DEFAULT_PACKING), 'power.dod': SOURCE.dodLeo, 'power.regulation': trackerOf('THEOS-2'),
    'propulsion.thrust': `Not published, nor is the kind of its engine. 4 N is kept from ${EARLIER} THEOS-2. For comparison, Sentinel-2 has thrusters of 1 N, four of them firing together (${S2_2007}, slide 96)`,
    'propulsion.isp': SOURCE.hydrazine,
    'propulsion.insertionDv': 'Left empty: the rocket carries the satellite close to this orbit, so no burn is counted here. It was to leave it at 600 × 617 km (Arianespace, launch kit of flight VV23, https://community.libre.space/uploads/short-url/feQS3sQB7zS2WrRtlChqq2vmPsB.pdf, p. 2), and the climb from there to 621 km takes about 7 m/s',
    'adcs.mode': 'Not published in what was read. A satellite with a camera is usually held on all three axes, to look at one place',
    'adcs.pointingDeg': `Not published. 0.05° is kept from ${EARLIER} THEOS-2. For comparison, Sentinel-2 has 0.069° (${S2_EOP}: 1,200 µrad)`,
    'adcs.wheelH': `Not published. 12 N·m·s is kept from ${EARLIER} THEOS-2. For comparison, Sentinel-2, which weighs more than twice as much, has the same 12 N·m·s (${S2_2007}, slide 94)`,
    'comms.txPowerW': 'Not published. Chosen: 20 W. For comparison, Sentinel-2 sends with 67.8 W, through a much wider beam',
    'comms.txAntennaD': `Not published. A small dish of 15 cm is kept from ${EARLIER} THEOS-2. Its beam of about 17° is easy to keep on the station`,
    'comms.lineLoss': `Not published. 1 dB is kept from ${EARLIER} THEOS-2. For comparison, SMAP's is 1.9 dB (${SMAP_JPL}, p. 32 of the file)`,
    'comms.frequency': `${T2_WMO}: 8,150 MHz`, 'comms.dataRate': `${T2_WMO}: 620 Mbit/s. eoPortal has about 140 Mbit/s`, 'comms.requiredEbN0': SOURCE.ebN0,
    'payload.aperture': `${T2_PBS_2}: a primary mirror of 500 mm`,
    'payload.focalLength': SOURCE.theos2Camera, 'payload.pixelPitch': SOURCE.theos2Camera, 'payload.pixels': SOURCE.theos2Camera,
    'payload.bits': `Not published in what was read. 12 bits are kept from ${EARLIER} THEOS-2. For comparison, ${T2_PERU}, has 12 bits too`,
  },
  ...estimated({
    ...SHARED_WHY, ...STATION_WHY, ...BOX_WHY, ...TORQUE_WHY, ...CAMERA_WHY, 'bus.dryMass': 'workedOut',
    'power.payloadW': 'chosen', 'power.busW': 'chosen', 'power.arrayArea': 'chosen', 'power.mount': 'chosen', 'power.cellEff': 'typical', 'power.dod': 'typical', 'power.regulation': 'chosen', 'power.batteryWh': 'chosen',
    'propulsion.thrust': 'chosen', 'propulsion.isp': 'typical', 'propulsion.insertionDv': 'leftEmpty', 'adcs.mode': 'typical', 'adcs.pointingDeg': 'chosen', 'adcs.wheelH': 'chosen',
    'comms.txPowerW': 'chosen', 'comms.txAntennaD': 'chosen', 'comms.lineLoss': 'chosen', 'comms.dataRate': 'workedOut', 'comms.requiredEbN0': 'typical',
    'payload.focalLength': 'workedOut', 'payload.pixelPitch': 'chosen', 'payload.pixels': 'chosen', 'payload.bits': 'chosen',
  }),
};

const s2Size = { width: 1.8, height: 3.4, depth: 2.35 };
const s2Load = `${S2_ESA}, p. 65: 1.4 kW in its working mode. An array of 1,700 W cannot give that all round the orbit, and the mean is not published, so the load here is about the most the array carries on any day of the year`;
const sentinel2: SatelliteTemplate = {
  id: 'sentinel2', group: 'world', derivedFrom: null, kind: 'earthObs', typicalOrbit: 'sso',
  // ESA (https://www.esa.int/Newsroom/Press_Releases/Second_Copernicus_environmental_satellite_safely_in_orbit), 23 June 2015. The app has only the later Vega-C
  rocket: { name: 'Vega', successor: 'vegac' },
  orbit: { perigee: 786e3, apogee: 786e3, inclination: 98.62, sso: true, ltan: 22.5 },
  design: {
    lifeYears: 7.25,
    bus: { dryMass: 1011, size: s2Size, cd: 2.2, cr: 1.3 },
    power: { payloadW: 266, busW: 660, payloadInEclipse: false, arrayArea: 7.2, cellEff: 0.275, mount: 'tracking', regulation: 'PPT', batteryWh: 2436, dod: 0.3, ...array('leo', 7.25, LAID_PACKING) },
    propulsion: { thrust: 4, isp: 220, propellant: 133, insertionDv: 6.9 },
    adcs: { mode: 'threeAxis', inertia: boxInertia(1144, s2Size), pointingDeg: 0.069, wheelH: 12, residualDipole: 5, cpOffset: 0.3 },
    comms: { txPowerW: 67.8, frequency: 8.26e9, txAntennaD: dishFor(4, 8.26e9), lineLoss: 1, dataRate: 520e6, requiredEbN0: 7, station: 'bangkok', minElDeg: 10, ...NEN_STATION },
    payload: { focalLength: 0.6, pixelPitch: 7.5e-6, pixels: 29_000, aperture: 0.15, bits: 12, wavelength: DIFFRACTION_WAVELENGTH },
  },
  wings: 1, panels: 3, // ESA, https://www.esa.int/Applications/Observing_the_Earth/Copernicus/A_wing_for_Sentinel-2A
  sources: {
    ...SHARED_SOURCES, ...STATION_SOURCES, ...boxSources('its published 1,144 kg and folded edges'), ...torqueSources(`5 A·m² is kept from ${EARLIER} an Earth-observation satellite`, `0.3 m is kept from ${EARLIER} an Earth-observation satellite`), ...CAMERA_SOURCES,
    lifeYears: `${S2_ESA}, p. 15: 7.25 years`,
    'orbit.perigee': `${S2_ESA}, p. 65: 786 km`, 'orbit.apogee': `${S2_ESA}, p. 65: 786 km`,
    'orbit.inclination': ssoSource(`98.62° (${S2_MISSION})`), 'orbit.sso': S2_MISSION,
    'orbit.ltan': `${S2_MISSION}: it crosses the equator southward at 10:30, so northward at 22:30`,
    'bus.dryMass': `${S2_SHEET}: 1,144 kg with 133 kg of fuel`, 'propulsion.propellant': `${S2_SHEET}: 1,144 kg with 133 kg of fuel. Earlier ESA papers have 123, 120 and 117 kg`,
    'bus.size.width': `${S2_ESA}, p. 65: 3.4 × 1.8 × 2.35 m folded`, 'bus.size.height': `${S2_ESA}, p. 65: 3.4 × 1.8 × 2.35 m folded`, 'bus.size.depth': `${S2_ESA}, p. 65: 3.4 × 1.8 × 2.35 m folded`,
    'power.payloadW': `${S2_2007}, slide 20: less than 266 W. ${S2_EOP}: about 170 W`, 'power.busW': s2Load,
    'power.arrayArea': `${S2_ESA}, p. 65: 7.2 m², 1,700 W at the end of life. Taken as the area laid with cells. The slides of 2007 have 2,302 W when new and 1,736 W at the end (${S2_2007}, slide 61); the 2,302 W match bare cells at 28 °C, if each is 30.18 cm², and not what the warm panel gives in orbit`,
    'power.mount': `One wing turns about one axis and leans 22.5° (a drawing in ${S2_POD}), which keeps the Sun within 10° of straight on, so it is taken as following the Sun`,
    'power.regulation': `${S2_2007}, slide 61: eight circuits that hold the array at its peak power`,
    'power.cellEff': 'AZUR SPACE 3G27 and 3G28 (https://connectivity.esa.int/projects/azur-space-triple-solar-cell-3g273g28-qualification): 27 and 28 %. Sentinel-2\'s are of this family, which of the two is not published',
    'power.Id': idSource('Packing 0.90, as the area is the part laid with cells'),
    'power.batteryWh': `${S2_ESA}, p. 65: 87 Ah at the end of life, on a 28 V bus (${S2_2007}, slide 63). The slides of 2007 have 102 Ah`, 'power.dod': SOURCE.dodLeo,
    'propulsion.thrust': `${S2_2007}, slide 96: thrusters of 1 N, four of them firing together`,
    'propulsion.isp': 'ArianeGroup, 1 N hydrazine thruster (https://www.space-propulsion.com/spacecraft-propulsion/hydrazine-thrusters/1n-hydrazine-thruster.html): 220 s',
    'propulsion.insertionDv': 'SpaceOps 2025, paper 617, on Sentinel-2C (https://publications.spaceops.org/2025/download_by_id.php?id=0617), pp. 15-16: 6.33 m/s in the plane and 0.57 m/s across it',
    'adcs.mode': `${S2_ESA}, p. 65: 3-axis stabilised, pointing at the Earth`, 'adcs.pointingDeg': `${S2_EOP}: 1,200 µrad (3σ)`, 'adcs.wheelH': `${S2_2007}, slide 94: 12 N·m·s`,
    'comms.txPowerW': 'eoPortal, Sentinel-1, the same X-band assembly (https://www.eoportal.org/ftp/satellite-missions/s/S1-2021_22032022/S1-2021.html, Table 6): 15.3 dBW in each of two channels, 67.8 W together',
    'comms.frequency': 'eoPortal, Sentinel-1, the same X-band assembly (https://www.eoportal.org/ftp/satellite-missions/s/S1-2021_22032022/S1-2021.html, Table 6): 8,095 and 8,260 MHz',
    'comms.txAntennaD': `${S2_2007}, slide 101: a shaped beam of 4 dBi out to 64°. This is the round dish with that gain`,
    'comms.lineLoss': `Not published for the way from the radio to the antenna. 1 dB is kept from ${EARLIER} an Earth-observation satellite. For comparison, SMAP's is 1.9 dB (${SMAP_JPL}, p. 32 of the file)`,
    'comms.requiredEbN0': `Not published in what was read. Its signal is 8PSK with trellis and Reed-Solomon coding (${S2_2007}, slide 101). Chosen: 7 dB. For comparison, the simpler OQPSK needs 5.52 dB (${PALO_RADIO}), and eight phases are harder to tell apart than four`,
    'comms.dataRate': `${S2_ESA}, p. 65: 520 Mbit/s`,
    'payload.focalLength': 'ISPRS Archives XXXIX-B1, 197 (2012, https://isprs-archives.copernicus.org/articles/XXXIX-B1/197/2012/isprsarchives-XXXIX-B1-197-2012.pdf), p. 198: 0.60 m',
    'payload.aperture': `${S2_ESA}, p. 25: 150 mm`, 'payload.pixelPitch': `${S2_EOP}, Table 6: 7.5 µm in the 10 m bands`,
    'payload.pixels': `${S2_2007}, slide 17: 29,000 across 290 km in the 10 m bands. ${S2_EOP}, Table 6, has 31,152 with the parts where its twelve detectors overlap`, 'payload.bits': `${S2_ESA}, p. 66: 12 bits`,
  },
  ...estimated({
    ...SHARED_WHY, ...STATION_WHY, ...BOX_WHY, ...TORQUE_WHY, ...CAMERA_WHY,
    'power.payloadW': 'workedOut', 'power.busW': 'closes', 'power.cellEff': 'part', 'power.mount': 'workedOut', 'power.batteryWh': 'workedOut', 'power.dod': 'typical',
    'propulsion.propellant': 'workedOut', 'comms.txAntennaD': 'workedOut', 'comms.lineLoss': 'chosen', 'comms.requiredEbN0': 'chosen',
  }),
};

const goesLoad = `${GOES}, Figure 11-2, read off its bars: the instruments about 930 W, all the rest about 2,800 W. P. 19-4 prints the whole: 3,535 W in June, and 4,410 W in the eclipse, at the end of life. One load stands here for the day and the shadow, so the battery is drained a little less on this page than in the book`;
const goes16: SatelliteTemplate = {
  id: 'goes16', group: 'world', derivedFrom: null, kind: 'weather', typicalOrbit: 'geo',
  // ULA (https://ulalaunch.com/about/news/2016/11/19/united-launch-alliance-successfully-launches-goes-r-satellite-for-nasa-and-noaa). The app has only the Atlas V 551, one solid booster more,
  // and there the flight ends on 33,810 × 35,695 km at 4.1° (tests/verdict-flights.test.ts), so the page does not begin with it
  rocket: { name: 'Atlas V 541' },
  design: {
    lifeYears: 15,
    bus: { dryMass: 2864.24, size: { width: 3.88, height: 6.13, depth: 2.69 }, cd: 2.2, cr: 1.3 },
    power: { payloadW: 930, busW: 2800, arrayArea: 26.62, cellEff: 0.283, mount: 'oneAxis', regulation: 'DET', batteryWh: 12_240, dod: 0.6, ...array('geo', 15) },
    propulsion: { thrust: 445, isp: 324, propellant: 2327.4, insertionDv: 1015 },
    adcs: { mode: 'threeAxis', inertia: [16_585.6, 8641.4, 12_694], pointingDeg: 0.0106, wheelH: 75, residualDipole: 10, cpOffset: 0.5 },
    comms: {
      txPowerW: 4.6, frequency: 8.22e9, txAntennaD: dishFor(33.65, 8.22e9), lineLoss: 0, dataRate: 105e6, requiredEbN0: 5.52, station: 'bangkok', minElDeg: 10,
      rxAntennaD: 16.4, rxNoiseK: noiseFor(16.4, 8.22e9, 36.5), losses: 2,
    },
    payload: null,
  },
  wings: 1, panels: 5, // the data book, p. 19-4
  sources: {
    ...SHARED_SOURCES, ...RING_SOURCES, ...torqueSources(`Chosen: 10 A·m², as in ${EARLIER} a communications satellite`, `Chosen: 0.5 m, as in ${EARLIER} a communications satellite`), 'orbit.raan': NO_NODE,
    lifeYears: `${GOES}, p. 2-1: 15 years on orbit`,
    'bus.dryMass': `${GOES}, p. 19-2: 5,191.64 kg at lift-off, less the fuel and oxidiser. NASA gives 2,857 kg without the helium (https://www.goes-r.gov/spacesegment/spacecraft.html)`,
    'propulsion.propellant': `${GOES}, p. 19-2: 1,627.7 kg of hydrazine and 699.7 kg of oxidiser`,
    'bus.size.width': `${GOES}, p. 19-1`, 'bus.size.height': `${GOES}, p. 19-1`, 'bus.size.depth': `${GOES}, p. 19-1`,
    'power.payloadW': goesLoad, 'power.busW': goesLoad,
    'power.arrayArea': `${GOES}, p. 19-4: five panels of 1.357 × 3.923 m, 4,830 W in June and 5,489 W in September at the end of life. The same book also has 4,960 W in June and 5,600 W in March (p. 11-3)`,
    'power.mount': `${GOES}, p. 19-4: the wing follows the Sun about a single axis`, 'power.regulation': `${GOES}, p. 11-2: direct energy transfer`,
    'power.cellEff': 'Spectrolab, UTJ cell (https://www.spectrolab.com/DataSheets/cells/PV%20UTJ%20Cell%205-20-10.pdf): 28.3 %', 'power.Id': idSource(DEFAULT_PACKING, PANEL_HEAT.high),
    'power.batteryWh': `${GOES}, p. 11-4: two batteries of 6,120 Wh`, 'power.dod': `${GOES}, p. 19-4: under 60 %`,
    'power.payloadInEclipse': 'Chosen: it watches the clouds by their heat too, so its instruments are taken to work in the shadow as in the light',
    'propulsion.thrust': `${GOES}, p. 19-5: 445 N`, 'propulsion.isp': 'Nammo, LEROS 1c (https://www.nammo.com/product/leros-1c/): 324 s. That it flies this engine is from a news site (https://www.nasaspaceflight.com/2021/07/goes-17-anomaly-july-2021/). Its arcjets, which hold it north and south, give about 570 s',
    'propulsion.insertionDv': `Worked out from the transfer orbit it was left in (ULA, https://www.ulalaunch.com/docs/default-source/news-items/av_goesr_mob.pdf) to the one before drift (${GOES}, Table 17-2), and on to the ring: 1,005 and 10 m/s`,
    'adcs.inertia.0': `${GOES}, p. 19-3, on station`, 'adcs.inertia.1': `${GOES}, p. 19-3, on station`, 'adcs.inertia.2': `${GOES}, p. 19-3, on station`,
    'adcs.mode': `${GOES}, p. 2-1: three-axis stabilized`, 'adcs.pointingDeg': `${GOES}, p. 19-6: 184.5 µrad (3σ)`, 'adcs.wheelH': `${GOES}, p. 12-1: 75 N·m·s`,
    'comms.txPowerW': `${GOES}, p. 19-11: an EIRP of at least 70.3 dBm through 33.65 dBi`, 'comms.frequency': `${GOES}, p. 19-11: 8,220 MHz`,
    'comms.txAntennaD': `${GOES}, p. 19-11: at least 33.65 dBi with its pointing error, 37.0 dBi at the most. This is the round dish with the least`,
    'comms.lineLoss': `None is added: the EIRP the book prints (${GOES}, p. 19-11) is what leaves the antenna, with every loss before it already taken off`,
    'comms.station': 'Chosen: Bangkok, as for every satellite here. GOES-16 stands over the Americas and is never seen from there. Only the length of the way counts here, and it is the same from any place that sees the satellite at the lowest elevation',
    'comms.dataRate': `${GOES}, p. 19-11: 105 Mbit/s`, 'comms.requiredEbN0': SOURCE.ebN0, 'comms.losses': SOURCE.paloStation,
    'comms.rxAntennaD': 'NOAA, GOES-R antennas at Wallops (archived 2017, https://webarchive.library.unt.edu/web/20170119082538id_/http://www.goes-r.gov/ground/facilities-antennas.html): 16.4 m',
    'comms.rxNoiseK': 'NOAA, GOES-R Ground Segment performance specification (archived 2017, https://webarchive.library.unt.edu/web/20170119082819id_/http://www.goes-r.gov/resources/docs/GOES-R_GS_FPS.pdf), p. 227: G/T of at least 36.5 dB/K, with this dish\'s gain',
  },
  ...estimated({
    ...SHARED_WHY, ...TORQUE_WHY, 'orbit.raan': 'leftEmpty', 'power.payloadW': 'workedOut', 'power.busW': 'workedOut', 'power.payloadInEclipse': 'chosen',
    'propulsion.isp': 'part', 'comms.txAntennaD': 'workedOut', 'comms.lineLoss': 'workedOut', 'comms.requiredEbN0': 'typical', 'comms.losses': 'receiver',
  }),
};

const galSize = { width: 1.2, height: 2.5, depth: 1.1 };
const E1 = 1.57542e9;
const galEirp = `${GAL_OHB}: 35.06 dBW on E1, 32.57 on E5 and 33.20 on E6 at the edge of the Earth; IGS measured 265 W for all three (https://files.igs.org/pub/station/general/igs_satellite_metadata.snx)`;
const galileo: SatelliteTemplate = {
  id: 'galileo', group: 'world', derivedFrom: null, kind: 'navigation', typicalOrbit: 'glonass',
  // the first two of this version, 22 August 2014 (Arianespace, launch kit VS09, https://sky-brokers.com/wp-content/uploads/2023/05/Arianespace-Launchkit-VS-09-Galileo-FOC-M1-SAT-5-6.pdf, pp. 3 to 6)
  rocket: { name: 'Soyuz-2.1b', vehicle: 'soyuz21b' },
  orbit: { perigee: 23_222e3, apogee: 23_222e3, inclination: 56, sso: false },
  design: {
    lifeYears: 12,
    bus: { dryMass: 667, size: galSize, cd: 2.2, cr: 1.3 },
    power: { payloadW: 800, busW: 475, arrayArea: 10.82, cellEff: 0.28, mount: 'tracking', regulation: 'DET', batteryWh: 3800, dod: 0.42, ...array('meo', 12, 0.717, 61.5) },
    propulsion: { thrust: 4, isp: 235, propellant: 63, insertionDv: 16 },
    adcs: { mode: 'threeAxis', inertia: boxInertia(730, galSize), pointingDeg: 0.3, wheelH: 20, residualDipole: 5, cpOffset: 0.3 },
    comms: {
      txPowerW: 120, frequency: E1, txAntennaD: dishFor(14.3, E1), lineLoss: 0, dataRate: 125, requiredEbN0: 5.52, station: 'bangkok', minElDeg: 10,
      rxAntennaD: 0.1, rxNoiseK: 290, losses: 2,
    },
    payload: null,
  },
  wings: 2, panels: 2, // the maker's sheet (GAL_OHB)
  sources: {
    ...SHARED_SOURCES, ...boxSources('its published 730 kg and folded edges'), ...torqueSources(`5 A·m² is kept from ${EARLIER} a navigation satellite`, `0.3 m is kept from ${EARLIER} a navigation satellite`),
    lifeYears: `${GAL_OHB}: more than 12 years`,
    'orbit.raan': `Left empty, so it is 0°. The satellites fly in three planes 120° apart (${GAL_EOP}); the plane settles which weeks of the year have the long shadows`,
    'orbit.perigee': 'ESA, Galileo satellites (https://www.esa.int/Applications/Satellite_navigation/Galileo/Galileo_satellites): 23,222 km', 'orbit.apogee': 'ESA, Galileo satellites (https://www.esa.int/Applications/Satellite_navigation/Galileo/Galileo_satellites): 23,222 km',
    'orbit.inclination': 'ESA, Galileo satellites (https://www.esa.int/Applications/Satellite_navigation/Galileo/Galileo_satellites): 56°',
    'bus.dryMass': `${GAL_EOP}: 730 kg with 63 kg of fuel and 30 kg of margin. Those launched weighed about 715 kg`, 'propulsion.propellant': `${GAL_EOP}: 63 kg`,
    'bus.size.width': `${GAL_OHB}: 2.5 × 1.2 × 1.1 m`, 'bus.size.height': `${GAL_OHB}: 2.5 × 1.2 × 1.1 m`, 'bus.size.depth': `${GAL_OHB}: 2.5 × 1.2 × 1.1 m`,
    'power.payloadW': `${GAL_ESPC}, p. 5: 1,250 to 1,300 W for the whole satellite, measured in orbit. How the payload and the bus share it is an estimate`,
    'power.busW': `${GAL_ESPC}, p. 5: 1,250 to 1,300 W for the whole satellite, measured in orbit. How the payload and the bus share it is an estimate`,
    'power.arrayArea': `${GAL_META}: two wings of 5.41 m². ${GAL_OHB}: 1.9 kW at the end of life. That is the least it can be, 1,904 W with the worst wear and one section of the array failed (${GAL_ESPC}, p. 1); the page counts the whole array, and how many sections it has is not printed`,
    'power.mount': `${GAL_META}: the wings turn about one axis and the satellite about another, so the panels stay square to the Sun`, 'power.regulation': `${GAL_ESPC}, p. 1: shunt regulators`,
    'power.cellEff': `${GAL_ESPC}, p. 1: 28 %`, 'power.Id': idSource(`Packing 0.717, 3.88 m² of cells on each wing's 5.41 m² (${GAL_META})`, `60 to 63 °C on the panel (${GAL_ESPC}, p. 1)`),
    'power.batteryWh': `${GAL_ESPC}, p. 4: 3,800 Wh`, 'power.dod': `No limit is published. 42 % is the deepest any has reached (${GAL_ESPC}, p. 6), on the two left in a wrong orbit with longer shadows. In this orbit 27 to 32 % is flown, and 35 % on average in an eclipse season was planned (p. 4)`,
    'power.payloadInEclipse': 'Chosen: a navigation satellite sends its signals all the time, so they go on in the shadow',
    'propulsion.thrust': `${GAL_EOP}: two sets of four thrusters of 1 N, one set taken as firing together`,
    'propulsion.isp': 'Moog, monopropellant thrusters (https://www.moog.com/content/dam/moog/literature/sdg/space/propulsion/moog-MonopropellantThrusters-Datasheet.pdf): its 1 N thruster has 235 s, and Moog built this propulsion system',
    'propulsion.insertionDv': 'Worked out from the fuel GSAT0223 used to reach its place, 4.97 kg of 716.4 kg (IGS, https://files.igs.org/pub/station/general/igs_satellite_metadata.snx)',
    'adcs.mode': `${GAL_EOP}: 3-axis stabilized`, 'adcs.pointingDeg': `${GAL_EOP}: 0.3° in pitch and roll, 1° in yaw`,
    'adcs.wheelH': `Not published in what was read, though it has reaction wheels (${GAL_EOP}). 20 N·m·s is kept from ${EARLIER} a navigation satellite. For comparison, Sentinel-2 has 12 N·m·s (${S2_2007}, slide 94) and GOES-16 has 75 N·m·s (${GOES}, p. 12-1)`,
    'comms.txPowerW': `${galEirp}. E1's share is 120 W`, 'comms.frequency': 'EUSPA, Galileo OS SIS ICD 2.1 (https://www.gsc-europa.eu/sites/default/files/sites/all/files/Galileo_OS_SIS_ICD_v2.1.pdf), p. 16: E1, 1,575.42 MHz',
    'comms.txAntennaD': `${galEirp}. The antenna is 1.4 m across and spreads its beam over the Earth; this is the round dish with the gain that gives, 14.3 dBi`,
    'comms.dataRate': 'EUSPA, Galileo OS SIS ICD 2.1 (https://www.gsc-europa.eu/sites/default/files/sites/all/files/Galileo_OS_SIS_ICD_v2.1.pdf), p. 25: 250 symbols a second at rate 1/2',
    'comms.requiredEbN0': SOURCE.ebN0,
    'comms.lineLoss': `None is added: the EIRP its maker prints (${GAL_OHB}) is what leaves the antenna, with every loss before it already taken off`,
    'comms.rxAntennaD': 'A small receiver in the hand. A dish of 10 cm has about 2 dBi here, near the 0 dBi antenna that the signal\'s strength on the ground is published for (EUSPA, Galileo OS SIS ICD 2.1, https://www.gsc-europa.eu/sites/default/files/sites/all/files/Galileo_OS_SIS_ICD_v2.1.pdf, p. 26)',
    'comms.rxNoiseK': 'A simple receiver at the warmth of a room, 290 K, the temperature that the noise of amplifiers is reckoned from',
    'comms.losses': `Chosen: 2 dB, as in ${EARLIER} a navigation satellite. Here it stands for the air and for a small antenna that does not look straight at the satellite`,
    'comms.station': 'Chosen: a receiver in Bangkok, near the students this page is for. The signal is for receivers everywhere',
  },
  ...estimated({
    ...SHARED_WHY, ...BOX_WHY, ...TORQUE_WHY, 'orbit.raan': 'chosen', 'bus.dryMass': 'workedOut',
    'power.payloadW': 'workedOut', 'power.busW': 'workedOut', 'power.payloadInEclipse': 'chosen', 'power.dod': 'workedOut', 'propulsion.isp': 'part', 'adcs.wheelH': 'chosen',
    'comms.txPowerW': 'workedOut', 'comms.txAntennaD': 'workedOut', 'comms.lineLoss': 'workedOut', 'comms.requiredEbN0': 'typical', 'comms.rxAntennaD': 'receiver', 'comms.rxNoiseK': 'receiver', 'comms.losses': 'chosen',
  }),
};

const thaicomSize = { width: 1.7, height: 1.75, depth: 1.8 };
const thaicomBody = `Not published. ${G2_BUS}?page=4), p. 4: 1.75 m high, 1.7 m wide and 1.8 m long. ${G2_HALL}, has the same 1.75 × 1.7 × 1.8 m`;
/** kg at lift-off, and dry by the mean ratio of three sister satellites (the brief's §5.1). */
const THAICOM_LAUNCH_MASS = 3025, THAICOM_DRY_MASS = 1270;
const thaicom8: SatelliteTemplate = {
  id: 'thaicom8', group: 'thai', derivedFrom: null, kind: 'comsat', typicalOrbit: 'geo',
  // src/data/thai-satellites.ts: 27 May 2016, an earlier Falcon 9 than the app's Block 5
  rocket: { name: 'Falcon 9 Full Thrust', vehicle: 'falcon9' },
  design: {
    lifeYears: 15,
    bus: { dryMass: THAICOM_DRY_MASS, size: thaicomSize, cd: 2.2, cr: 1.3 },
    power: { payloadW: 4100, busW: 1000, arrayArea: 29.1, cellEff: 0.283, mount: 'oneAxis', regulation: 'DET', batteryWh: 9680, dod: 0.8, ...array('geo', 15, 0.89) },
    propulsion: { thrust: 450, isp: 326, propellant: THAICOM_LAUNCH_MASS - THAICOM_DRY_MASS, insertionDv: 1487 },
    adcs: { mode: 'threeAxis', inertia: boxInertia(THAICOM_LAUNCH_MASS, thaicomSize), pointingDeg: 0.1, wheelH: 50, residualDipole: 10, cpOffset: 0.3 },
    comms: {
      txPowerW: 120, frequency: 11.52e9, txAntennaD: dishFor(35.7, 11.52e9), lineLoss: 1.5, dataRate: 59.4e6, requiredEbN0: 3.65, station: 'bangkok', minElDeg: 10,
      rxAntennaD: 0.6, rxNoiseK: 250, losses: 4,
    },
    payload: null,
  },
  wings: 2, panels: 4, // the maker's sheet, p. 2
  sources: {
    ...SHARED_SOURCES, ...RING_SOURCES, ...boxSources('its published 3,025 kg and the edges of the bus'), ...torqueSources(`10 A·m² is kept from ${EARLIER} a communications satellite`, `0.3 m is kept from ${TH8_BEFORE}`), 'orbit.raan': NO_NODE,
    lifeYears: `${TH8_OPERATOR}: 15 years. SpaceX says the same, and the maker at least 15`,
    'bus.dryMass': 'Not published. Three satellites on the same bus lifted off at 3,000 kg: Amazonas 4A, 1,241 kg dry (Hispasat, https://www.hispasat.com/en/fleet-and-infrastructure/satellite-fleet/hispasat-74w-1), Intelsat New Dawn, 1,283 kg (Arianespace, https://sky-brokers.com/wp-content/uploads/2020/10/Arianespace-Launchkit-YahSat-Y1A.pdf, p. 7), and SKY Mexico-1, 1,250 kg (https://satbeams.com/satellites/2660-sky-mexico-1, which has 2,475 kg at lift-off; its launch kit, https://sky-brokers.com/wp-content/uploads/2025/11/Arianespace-Launchkit-VA223-DIRECTV-15.pdf, p. 4, has 3,000 kg). This is their mean share, 0.419, of 3,025 kg',
    'propulsion.propellant': `${TH8_PRESS}: 3,025 kg at lift-off, less the estimated dry mass. It is the fuel of both its propulsion systems, which the page burns in one engine, and the gas that pushes it. The operator prints about 3,000 kg and the maker less than 3,200 kg`,
    'bus.size.width': thaicomBody, 'bus.size.height': thaicomBody, 'bus.size.depth': thaicomBody,
    'power.payloadW': `${TH8_MAKER}, p. 1: about 5 kW. The array as this page works it out does not carry that at the end of its life, so this is the most that it does carry beside the bus's load, in whole hundreds of watts. At SES-8's 5 kW for 24 channels it would feed about 19 of them. The maker offers this bus for payloads of up to 5,550 W after 15 years (${G2_BUS}?page=4), p. 4), which is more than this page's estimate gives`,
    'power.busW': 'Not published. SKY Mexico-1, a satellite of the same kind, has 6.0 kW at the end of its life (Arianespace, https://sky-brokers.com/wp-content/uploads/2025/11/Arianespace-Launchkit-VA223-DIRECTV-15.pdf, p. 4) and a payload of about 5.0 kW (Orbital, https://www.manualsdir.com/manuals/569875/orbital-skym-1.html, p. 1). It is the least of four such satellites, 1.0 to 2.2 kW, since each remainder holds a margin too',
    'power.arrayArea': `${TH8_MAKER}, p. 2: two wings of four panels. The panels' size is not published: 3.64 m² each (2.17 × 1.68 m), measured on the drawing of Galaxy XII, with the same bus, in its launch kit (https://sky-brokers.com/wp-content/uploads/2021/01/Arianespace-Launchkit-Panamsat-Galaxy-XII.pdf, p. 8)`,
    'power.cellEff': `${TH8_MAKER}, p. 2: UTJ cells. 28.3 % is Spectrolab's for its cells of that name under 32 cm² (https://www.spectrolab.com/DataSheets/cells/PV%20UTJ%20Cell%205-20-10.pdf); its larger ones have 27.6 to 27.7 %. Whose cells these are is not said`,
    'power.mount': `Not published for this satellite. ${G2_HALL}: the panels turn about an axis in line with the Earth's poles`,
    'power.Id': idSource(`Packing 0.89, counted on the maker's drawing of the satellite (${TH8_MAKER}, p. 1), give or take: 0.87 to 0.92. It has 24 rows of about 52 cells on a panel, less about 25 left out at its fittings. That each is Spectrolab's smaller cell of this name, 26.62 cm² (https://www.spectrolab.com/DataSheets/cells/PV%20UTJ%20Cell%205-20-10.pdf, p. 1), is an assumption. They come to 3.25 of the panel's 3.64 m²`, PANEL_HEAT.high),
    'power.regulation': `Not published. ${G2_BUS}), p. 1, says only that its power is regulated to 36 V. Direct energy transfer is kept from ${TH8_BEFORE}`,
    'power.batteryWh': `${TH8_MAKER}, p. 2: lithium-ion batteries, with no size. Two of more than 4,840 Wh are printed for ${G2_SES8} and for eleven more satellites on this bus; Amazonas 4A has two of more than 5,053 Wh (https://www.manualsdir.com/manuals/569874/orbital-amazonas-4a.html?page=2)`,
    'power.dod': SOURCE.dodGeo,
    'power.payloadInEclipse': 'Chosen: its television goes on day and night, so the battery feeds the payload in the shadow',
    'propulsion.thrust': `${BT4}: 450 N. Its own releases say 500 N. That this satellite has one is from the press (https://www.nasaspaceflight.com/2016/05/falcon-9-thaicom-8-launch/)`,
    'propulsion.isp': `${BT4}: 326 s. Its brochure has 329 s. The small thrusters that hold the satellite in its place give less`,
    'propulsion.insertionDv': 'Worked out from the transfer orbit it was tracked in, 347 × 90,190 km at 21.2° (Jonathan\'s Space Report 726, https://planet4589.org/space/jsr/back/news.726.txt): two burns, with the turn of the plane shared so that together they are least',
    'adcs.mode': `${TH8_MAKER}, p. 2: 3-axis stabilized, with thrusters and reaction wheels`,
    'adcs.wheelH': `Not published. 50 N·m·s is kept from ${EARLIER} a communications satellite. For comparison, GOES-16, a heavier satellite in the same ring, has 75 N·m·s (${GOES}, p. 12-1)`,
    'adcs.pointingDeg': 'Not published for this satellite. Orbital on payloads hosted on the same bus (https://www.manualsdir.com/manuals/569838/orbital-geostar-hosted-payloads.html?page=2), p. 2: 0.1° or better',
    'comms.txPowerW': `Not published for this satellite. ${G2_SES8}: 120 W for each channel`,
    'comms.frequency': `${TH8_CARRIER}: 11,520 MHz, one of its television channels for South-East Asia`,
    'comms.txAntennaD': `Not published. This is the round dish of 35.7 dBi, which gives 55 dBW over Thailand from 120 W with 1.5 dB lost before it. The 1.5 dB are an assumption. The 55 dBW, good to about 3 dB, are worked out from the 47 dBW of Amazonas 4A's map (https://sky-brokers.com/wp-content/uploads/2020/10/Hispasat-74W-1-Satellite-footprint.pdf) by the size of the two beams, if the outline that Thaicom draws is the same kind of line. Star One C3's map (https://sky-brokers.com/wp-content/uploads/2020/10/Embratel-Star-One-C3-Satellite-footprints.pdf), worked the same way and brought from its 140 W to 120 W, gives 52.5 dBW; the power of Amazonas 4A's transmitters is not published. Its real reflectors, 2.4 to 2.7 m, shape the beam (${TH8_MAKER}, p. 2)`,
    'comms.lineLoss': 'Not published: an assumption. The antenna is worked out with the same 1.5 dB, so another figure would change the antenna with it and leave the 55 dBW as they are',
    'comms.minElDeg': 'Chosen, as for every satellite here. From Bangkok this one stands about 60° up, so the real way is shorter and its signal a little stronger',
    'comms.station': 'Chosen: a home in Bangkok, in the beam that covers Thailand',
    'comms.dataRate': `Worked out from 30 million symbols a second in 8PSK 2/3 (${TH8_CARRIER}) at 1.980636 bits each (${TH8_DVB})`,
    'comms.requiredEbN0': `Worked out from the E_s/N₀ of 6.62 dB for 8PSK 2/3 (${TH8_DVB}). A real receiver needs a little more`,
    'comms.rxAntennaD': 'A 60 cm dish sold in Thailand for this satellite (https://www.storetexshop.com/product/5647/%E0%B8%8A%E0%B8%B8%E0%B8%94%E0%B8%88%E0%B8%B2%E0%B8%99%E0%B8%94%E0%B8%B2%E0%B8%A7%E0%B9%80%E0%B8%97%E0%B8%B5%E0%B8%A2%E0%B8%A1-psi-60cm-%E0%B8%9E%E0%B8%A3%E0%B9%89%E0%B8%AD%E0%B8%A1-lnb-universal-infosat-%E0%B8%A3%E0%B8%B8%E0%B9%88%E0%B8%99-true-8-%E0%B8%A3%E0%B8%AD%E0%B8%87%E0%B8%A3%E0%B8%B1%E0%B8%9A-thaicom-5-6-8)',
    'comms.rxNoiseK': 'A home receiver in rain that takes 4 dB: about 100 K in a clear sky and 250 K then. An estimate from 50 K for the sky and the feed and 0.7 dB for the amplifier; sellers claim 0.3 dB (https://www.9sats.com/product/177649-170959/lnb-ku-band-thaisat-uni-s2-universal), which would give about 70 K and 220 K',
    'comms.losses': 'Rain at Bangkok, 12.2 GHz: 4 dB, passed 0.2 % of the time (an operator\'s slides at an ITU seminar, 2012, https://www.itu.int/dms_pub/itu-r/md/12/iturka.band/c/R12-ITURKA.BAND-C-0017!!PDF-E.pdf). Nothing is added for the receiver\'s own loss, which a real set has',
  },
  ...estimated({
    ...SHARED_WHY, ...BOX_WHY, ...TORQUE_WHY, 'orbit.raan': 'leftEmpty', 'bus.dryMass': 'sister', 'bus.size.width': 'sister', 'bus.size.height': 'sister', 'bus.size.depth': 'sister',
    'power.payloadW': 'closes', 'power.busW': 'sister', 'power.arrayArea': 'sister', 'power.cellEff': 'part', 'power.mount': 'sister', 'power.regulation': 'chosen', 'power.batteryWh': 'sister', 'power.dod': 'typical', 'power.payloadInEclipse': 'chosen',
    'propulsion.thrust': 'part', 'propulsion.isp': 'part', 'propulsion.propellant': 'workedOut', 'adcs.pointingDeg': 'sister', 'adcs.wheelH': 'chosen',
    'comms.txPowerW': 'sister', 'comms.txAntennaD': 'sister', 'comms.lineLoss': 'chosen', 'comms.rxAntennaD': 'receiver', 'comms.rxNoiseK': 'receiver', 'comms.losses': 'receiver',
  }),
};

const smapSize = { width: 0.9, height: 1.5, depth: 0.9 };
const smapLoad = 'JPL (https://hdl.handle.net/2014/42974), p. 7: 1,023 W for the whole satellite while it measures, in the design of 2012. It is the lowest of three: eoPortal has 1,351 W with a reserve, and the press kit of 2015 has 1,450 W (https://www.jpl.nasa.gov/news/press_kits/smaplaunch.pdf). How the instrument and the bus share it is an estimate, in the proportion of eoPortal\'s 448 and 903 W, which hold a reserve (https://www.eoportal.org/satellite-missions/smap)';
const SMAP_ACROSS = 'Not published in what was read. Chosen as twice the 470 kg·m² measured about the axis it spins on, since the reflector stands on a boom far from the body';
const smap: SatelliteTemplate = {
  id: 'smap', group: 'world', derivedFrom: null, kind: 'science', typicalOrbit: 'sso',
  // JPL (https://www.jpl.nasa.gov/news/nasas-smap-earth-mission-launches/), 31 January 2015. The app has no rocket near it
  rocket: { name: 'Delta II' },
  orbit: { perigee: 671e3, apogee: 687.8e3, inclination: 98.122, sso: true, ltan: 18 },
  design: {
    lifeYears: 3,
    bus: { dryMass: 863, size: smapSize, cd: 2.2, cr: 1.3 },
    power: { payloadW: 339, busW: 684, arrayArea: 7.9, cellEff: 0.28, mount: 'sunSide', regulation: 'DET', batteryWh: 2184, dod: 0.3, ...array('leo', 3, 0.8) },
    propulsion: { thrust: 18, isp: 216, propellant: 81, insertionDv: 25.4 },
    // about the spin axis 470 as flown; across it, with the reflector 5 m up, twice that: an estimate
    adcs: { mode: 'threeAxis', inertia: [940, 940, 470], pointingDeg: 0.1, wheelH: 250, residualDipole: 5, cpOffset: 0.5 },
    comms: {
      txPowerW: 8, frequency: 8.18e9, txAntennaD: dishFor(3.5, 8.18e9), lineLoss: 1.9, dataRate: 130e6, requiredEbN0: 5.52, station: 'bangkok', minElDeg: 10,
      rxAntennaD: 11.3, rxNoiseK: noiseFor(11.3, 8.18e9, 36.8), losses: 2,
    },
    payload: null,
  },
  panelRow: 3, // SMAP_JPL, p. 23 of the file; its Figures 2-1 and 2-2 (p. 21) show one on a face of the body and one to each side
  sources: {
    ...SHARED_SOURCES, ...torqueSources(`5 A·m² is kept from ${EARLIER} a science satellite`, 'Chosen: 0.5 m'),
    lifeYears: 'NASA, SMAP Handbook (2014, https://smap.jpl.nasa.gov/system/internal_resources/details/original/178_SMAP_Handbook_FINAL_1_JULY_2014_Web.pdf): three years',
    'orbit.perigee': `${SMAP_JPL}, p. 18 of the file`, 'orbit.apogee': `${SMAP_JPL}, p. 18 of the file`, 'orbit.inclination': ssoSource(`98.122° (${SMAP_JPL}, p. 18 of the file)`), 'orbit.sso': `${SMAP_JPL}, p. 14 of the file`,
    'orbit.ltan': 'JPL (https://hdl.handle.net/2014/43045), p. 2: 18:00',
    'bus.dryMass': 'JPL (https://hdl.handle.net/2014/45911), pp. 3 and 8: 944 kg at launch with 81 kg of fuel', 'propulsion.propellant': 'JPL (https://hdl.handle.net/2014/45911), p. 8: 81 kg',
    'bus.size.width': `${SMAP_KIT}, p. 7: 1.5 × 0.9 × 0.9 m`, 'bus.size.height': `${SMAP_KIT}, p. 7: 1.5 × 0.9 × 0.9 m`, 'bus.size.depth': `${SMAP_KIT}, p. 7: 1.5 × 0.9 × 0.9 m`,
    'power.payloadW': smapLoad, 'power.busW': smapLoad,
    'power.arrayArea': `${SMAP_JPL}, p. 23 of the file: 7.9 m² in three panels. ${SMAP_KIT}, p. 25: about 2 kW when new. JPL's paper on its power system (https://hdl.handle.net/2014/44902, p. 3) has about 1.8 kW`,
    'power.mount': 'JPL (https://hdl.handle.net/2014/44902), p. 1: three panels that unfold and stay fixed, on the side of the orbit the Sun is on', 'power.regulation': 'JPL (https://hdl.handle.net/2014/44902), p. 2: direct energy transfer',
    'power.cellEff': 'JPL (https://hdl.handle.net/2014/42974), p. 8: 28 %', 'power.Id': idSource(`Packing about 0.80 (${SMAP_JPL}, p. 23 of the file)`),
    'power.batteryWh': 'JPL (https://hdl.handle.net/2014/44902), p. 3: 78 Ah when new, at 28 V', 'power.dod': SOURCE.dodLeo,
    'power.payloadInEclipse': 'Chosen: its radar and radiometer need no daylight, so they are taken to work in the shadow too',
    'propulsion.thrust': `${SMAP_JPL}, p. 23 of the file: thrusters of 4.5 N, four of them firing together`, 'propulsion.isp': 'JPL (https://hdl.handle.net/2014/47564), p. 2: 216 s on average',
    'propulsion.insertionDv': 'JPL (https://hdl.handle.net/2014/43045), p. 12: 25.4 m/s was kept for it. 7.3 m/s was used (https://hdl.handle.net/2014/47564, p. 1)',
    'adcs.inertia.0': SMAP_ACROSS, 'adcs.inertia.1': SMAP_ACROSS,
    'adcs.inertia.2': 'JPL (https://hdl.handle.net/2014/47542), p. 3: 234.7 for the part that spins and 235.7 for the rest, measured in flight',
    'adcs.mode': 'JPL (https://hdl.handle.net/2014/45911), p. 3: 3-axis stabilized, with a part that spins',
    'adcs.pointingDeg': 'JPL (https://hdl.handle.net/2014/45911), p. 25: 0.1° (3σ)', 'adcs.wheelH': 'JPL (https://hdl.handle.net/2014/45911), p. 13: 250 N·m·s',
    'comms.txPowerW': `${SMAP_JPL}, p. 37 of the file: 8 W`, 'comms.frequency': `${SMAP_JPL}, p. 37 of the file: 8,180 MHz`,
    'comms.txAntennaD': `${SMAP_JPL}, p. 35 of the file: at least 3.5 dBi towards the horizon. This is the round dish with that gain`,
    'comms.minElDeg': `${SMAP_JPL}, p. 53 of the file: it sends its data only when it stands more than 10° above a station's horizon`,
    'comms.lineLoss': `${SMAP_JPL}: 1.9 dB`, 'comms.dataRate': `${SMAP_JPL}, p. 30 of the file: 130 Mbit/s`,
    'comms.rxAntennaD': `${SMAP_JPL}, p. 55 of the file: 11.3 m`, 'comms.losses': SOURCE.paloStation,
    'comms.rxNoiseK': 'NASA, Near Earth Network Users\' Guide (https://essp.larc.nasa.gov/EVM-3/pdf_files/453-UG-002905.pdf), p. 45: G/T of 36.8 dB/K at Svalbard, with this dish\'s gain',
    'comms.requiredEbN0': SOURCE.ebN0,
  },
  ...estimated({
    'power.Id': 'rule', 'power.degPerYear': 'rule', 'bus.cd': 'typical', 'comms.station': 'chosen', ...TORQUE_WHY, 'adcs.inertia.0': 'chosen', 'adcs.inertia.1': 'chosen',
    'power.payloadW': 'workedOut', 'power.busW': 'workedOut', 'power.payloadInEclipse': 'chosen', 'power.dod': 'typical', 'comms.txAntennaD': 'workedOut', 'comms.requiredEbN0': 'typical', 'comms.losses': 'receiver',
  }),
};

/** The satellites that flew, in the order the picker lists them: Thailand's own first. */
export const FLOWN_SATELLITES: readonly SatelliteTemplate[] = [rtafNapa2, gistdaTheos2, thaicom8, sentinel2, goes16, galileo, smap];
