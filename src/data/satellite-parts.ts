/**
 * What the satellite templates share (src/data/satellite-templates.ts and
 * flown-satellites.ts): the sources of the cores' defaults, the receiving
 * station of a link, and the inertia of a box.
 */

const TUD = 'B.T.C. Zandbergen, Spacecraft bus design and sizing, TU Delft 2020 (https://repository.tudelft.nl/file/File_124a068a-158f-4b40-a44f-9ba407a14845)';
export const SOURCE = {
  cell: 'NASA, State-of-the-Art of Small Spacecraft Technology, ch. 3 Power (2026 edition), Table 3-1: AZUR Space 3G30-Adv triple-junction cell, 29.5 % at beginning of life (https://www.nasa.gov/smallsat-institute/sst-soa/power-subsystems)',
  smad: 'MIT OCW 16.851 Satellite Engineering (2003), Problem Set 4 solution, Table 1, SMAD\'s sizing values: I_d 0.77, multijunction cells lose 0.5 % a year, peak-power tracking X_d 0.80 / X_e 0.60, battery-to-load efficiency 0.9 (https://ocw.mit.edu/courses/16-851-satellite-engineering-fall-2003/81f80cdc5f01208a496a412a52b00a71_ps4_cg_solution.pdf)',
  dodLeo: `D.L. Britton and T.B. Miller, Battery Fundamentals and Operations, NASA Glenn 2000, as Table 42 of ${TUD}, p. 125: EOS Terra and Aqua flew 30 % in low orbit`,
  dodGeo: `${TUD}, p. 125: in GEO, with some 90 eclipses a year, "much higher values (80%)"`,
  apogeeKick: `${TUD}, Fig. 11, book p. 26: a GEO communications satellite's apogee kick from a Proton's transfer orbit, 1836.5 m/s, in a 15-year budget`,
  geoLife: `${TUD}, Fig. 11, book p. 26: the 15-year GEO budget`,
  cr: 'IADC Space Debris Mitigation Guidelines, IADC-02-01 Rev. 4 (2025), §5.3.1.1, doc p. 13: C_R "typically in the range of about 1.2 to 1.5" (https://www.unoosa.org/res/oosadoc/data/documents/2025/aac_105c_12025crp/aac_105c_12025crp_9_0_html/AC105_C1_2025_CRP09E.pdf)',
  palo: 'S. Palo et al., Expanding CubeSat Capabilities with a Low Cost Transceiver, 28th AIAA/USU SmallSat (2014), Table 1: X-band at 8380 MHz, 1 W, 0.4 dB line loss, a 0 dBic antenna, 12.5 Mbit/s, OQPSK with convolutional coding at E_b/N₀ 5.52 dB for a bit error rate of 1e-6 (NTRS 20150000169, https://ntrs.nasa.gov/api/citations/20150000169/downloads/20150000169.pdf)',
  paloStation: 'S. Palo et al. 2014, Table 1: NASA Near Earth Network\'s 11.28 m dish; the system noise temperature 189.7 K and the 2.0 dB of atmosphere are derived from its gain less its G/T and from its flux line, as tests/link.test.ts does (https://ntrs.nasa.gov/api/citations/20150000169/downloads/20150000169.pdf)',
  ebN0: 'S. Palo et al. 2014, Table 1: OQPSK with convolutional coding, E_b/N₀ 5.52 dB at a bit error rate of 1e-6 (https://ntrs.nasa.gov/api/citations/20150000169/downloads/20150000169.pdf)',
  starinDipole: 'S.R. Starin and J. Eterno, Attitude Determination and Control Systems, NTRS 20110007070, Table 19-4: FireSat\'s residual dipole of 1 A·m² (https://ntrs.nasa.gov/api/citations/20110007070/downloads/20110007070.pdf)',
  napa2Mass: 'GCAT, J. McDowell (https://planet4589.org/space/gcat/), satcat.tsv of 2026-09-24, NORAD 48963: 10 kg',
  napa2Size: 'Janes, "SpaceX launches Royal Thai Air Force\'s second Earth-observation satellite", 2021: 20 × 10 × 34.05 cm (https://www.janes.com/defence-intelligence-insights/defence-news/spacex-launches-royal-thai-air-forces-second-earth-observation-satellite)',
  napa2Orbit: 'The orbit NAPA-2 flew a month after launch, 520 × 540 km at 97.5°, sun-synchronous (SatTrackCam Leiden, M. Langbroek, August 2021, https://sattrackcam.blogspot.com/2021/08/; src/data/thai-satellites.ts)',
  theos2: 'eoPortal, THEOS-2 (https://www.eoportal.org/satellite-missions/theos-2): 621 km sun-synchronous, descending node at 10:00–10:30, a ten-year design life, X-band at about 140 Mbit/s, 425 kg',
  theos2Camera: 'O04\'s example camera, 16.1 m, 13 µm and 20 600 pixels (src/ui/orbit/applications-panel.ts), which gives THEOS-2\'s published 0.5 m and 10.3 km from 621 km (eoPortal) — an example, not its real design',
  hydrazine: 'M.J. Patterson and S.R. Oleson, NASA TM-113111 (1997), Table III: a hydrazine thruster at 223 s (https://ntrs.nasa.gov/api/citations/19980017819/downloads/19980017819.pdf)',
  catalogue: 'The Launch section\'s satellite class (src/data/satellites.ts): the class\'s typical mass, engine and size, not any one satellite\'s',
} as const;

/**
 * The principal moments of inertia of a uniform box of the bus's mass and
 * edges, kg·m²: m(b² + c²)/12 about each axis. An estimate (a real bus is not
 * uniform, and its wings add to two of the three), and labelled one.
 */
export function boxInertia(mass: number, size: { width: number; height: number; depth: number }): [number, number, number] {
  const { width: w, height: h, depth: d } = size;
  const round = (x: number): number => Number(x.toPrecision(3));
  return [round((mass * (h * h + d * d)) / 12), round((mass * (w * w + d * d)) / 12), round((mass * (w * w + h * h)) / 12)];
}

/** A receiving station on the ground: NASA NEN's 11.28 m dish as Palo et al. give it, and the path's other losses (all sourced to them). */
export const NEN_STATION = { rxAntennaD: 11.28, rxNoiseK: 189.7, losses: 2 };
export const NEN_SOURCES = { 'comms.rxAntennaD': SOURCE.paloStation, 'comms.rxNoiseK': SOURCE.paloStation, 'comms.losses': SOURCE.paloStation };
