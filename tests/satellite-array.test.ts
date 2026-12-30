/**
 * The solar array of a real satellite (plan S20, Phase 5, topic 5; the brief
 * is docs/development/plan/S20-P5-satellite.md, section 3), held to its
 * sources and to revolutions added up here point by point. Written from the
 * brief alone, without sight of the code, by someone who did not write it.
 *
 * Sources, with the page beside each figure below:
 * - CR-195029: NASA CR-195029 (NTRS 19950018008), the factors of an
 *   assembled panel on p. 2-38, a low orbit's panel temperature on p. 2-40:
 *   https://ntrs.nasa.gov/api/citations/19950018008/downloads/19950018008.pdf
 * - JPL SP 43-38: Rauschenbach, *Solar Cell Array Design Handbook*, vol. I,
 *   JPL 1976 (NTRS 19770007250), panel temperatures on p. 8.5-4, the angles
 *   of a one-axis wing on pp. 9.10-6 and 9.10-7:
 *   https://ntrs.nasa.gov/api/citations/19770007250/downloads/19770007250.pdf
 * - Landis and Bailey, AIAA-2002-0718 (NTRS 20030006444), p. 2, Table 2:
 *   https://ntrs.nasa.gov/api/citations/20030006444/downloads/20030006444.pdf
 * - The cells' data sheets: AZUR SPACE TJ 3G30C-Advanced 8 x 8 cm, p. 2;
 *   SolAero ZTJ, p. 2; Spectrolab XTJ Prime, pp. 1 and 2; Spectrolab UTJ,
 *   p. 2.
 * - The fluence in medium orbit: Aerospace 2025, 12, 633,
 *   https://www.mdpi.com/2226-4310/12/7/633
 * - The 2027 June solstice (21 June 14:11 UTC) and September equinox (23
 *   September 06:02 UTC): US Naval Observatory,
 *   https://aa.usno.navy.mil/api/seasons?year=2027
 *
 * Each tolerance is written in the comment before its first comparison, and
 * was fixed without sight of the code it tests. A closed identity is held to
 * 1e-9 relative.
 */
import { describe, expect, it } from 'vitest';
import {
  ARRAY_ASSEMBLY, ARRAY_PACKING, CELL_TEMPERATURE, CELL_TEMPERATURE_COEFFICIENT, FLUENCE_PER_YEAR, LAID_PACKING, MIN_SUN, SOLAR_FLUX_1AU,
  WORST_SUN_ANGLE, arrayArea, arrayLife, arrayLossPerYear, arrayPowerRequired, cellsRemaining, inherentDegradation, sizeArrayOverYear,
  solarFlux, sunOnMount, zenithBattery, type ArrayMount,
} from '../src/orbit/power';
import { betaAngle, eclipseFraction, eclipseYear, sampledEclipse, worstEclipse } from '../src/orbit/eclipse';
import { orbitFacts, stateAt, type Orbit } from '../src/orbit/kepler';
import { inSunlight } from '../src/orbit/passes';
import { GEO_RADIUS } from '../src/orbit/applications';
import { julianDate } from '../src/physics/orbital';
import { DEG, R_EARTH } from '../src/physics/constants';

/** Closed identities, relative. */
const EXACT = 1e-9;
/** The difference of two numbers relative to the second. */
const off = (x: number, ref: number): number => Math.abs(x / ref - 1);

const CLASSES = ['leo', 'meo', 'geo'] as const;
const MOUNTS = ['tracking', 'oneAxis', 'sunSide', 'body', 'zenith', 'spinner'] as const satisfies readonly ArrayMount[];

const JD0 = 2461406.5; // 2027-01-01 00:00 UTC
const circle = (h: number, i: number, raan: number): Orbit => ({ a: R_EARTH + h, e: 0, i: i * DEG, raan: raan * DEG, argp: 0, m0: 0, jd0: JD0 });
/** Orbits of the brief's satellites. On 1 January 2027 a node at 78.7° is the local time 22:30, one at 11.2° is 18:00. */
const SENTINEL2 = circle(786e3, 98.62, 78.7);
const SMAP = circle(685e3, 98.12, 11.2);
const NAPA2 = circle(530e3, 97.5, 340);
const GALILEO: Orbit = { ...circle(23222e3, 56, 40), m0: 1 };
const GEO: Orbit = { a: GEO_RADIUS, e: 0, i: 0, raan: 0, argp: 0, m0: 3, jd0: JD0 };
const ELLIPSE: Orbit = { a: R_EARTH + 10000e3, e: 0.4, i: 63.4 * DEG, raan: 100 * DEG, argp: 270 * DEG, m0: 0.5, jd0: JD0 };

// ─── 3.1 ────────────────────────────────────────────────────────────────────

describe('the inherent degradation, from its parts (brief 3.1)', () => {
  it('has the parts its sources print', () => {
    // Assembly, CR-195029 p. 2-38: glassing 0.985, mismatch 0.980, measurement 0.980, harness and diodes 0.960,
    // whose product is 0.90815, written 0.908. Tolerance: half a unit of that third digit. With the page's packing
    // of 0.900 and cleanliness of 0.990 they are its own "COMBINED 0.809", the check that these are the right lines.
    const assembly = 0.985 * 0.98 * 0.98 * 0.96;
    expect(Math.abs(assembly * 0.9 * 0.99 - 0.809)).toBeLessThanOrEqual(0.0005);
    expect(Math.abs(ARRAY_ASSEMBLY - assembly)).toBeLessThanOrEqual(0.0005);
    // Packing: the mean of four spacecraft, Galileo 0.717, SMAP 0.80, GOES-R 0.67 and Sentinel-2 at the middle of
    // 0.70 to 0.80, is 0.735, taken as 0.74 (the brief's own evidence; no handbook page gives it).
    expect(ARRAY_PACKING).toBe(0.74);
    expect(Math.abs((0.717 + 0.8 + 0.67 + 0.75) / 4 - ARRAY_PACKING)).toBeLessThanOrEqual(0.006);
    // An area published as laid with cells still has the gaps between them: 0.900, CR-195029 table 2-9, p. 2-38.
    expect(LAID_PACKING).toBe(0.9);
    // Temperature, °C: 70 in low orbit, CR-195029 p. 2-40 ("Assuming a typical temperature of 70°C"); 54 in medium
    // and 53 in geostationary orbit, JPL SP 43-38 p. 8.5-4.
    expect(CELL_TEMPERATURE).toEqual({ leo: 70, meo: 54, geo: 53 });
    // Its coefficient, new cells, per K: AZUR −0.00232 (p. 2), ZTJ −0.00215 (p. 2: −85.7 µW/(cm² K) of a 29.5 % cell
    // on 135.3 mW/cm²), UTJ −0.00269 (p. 2), XTJ Prime −0.00233 (p. 2).
    expect(CELL_TEMPERATURE_COEFFICIENT).toBe(-0.0023);
    const sheets = [-0.00232, -85.7e-6 / (0.295 * 0.1353), -0.00269, -0.00233];
    expect(CELL_TEMPERATURE_COEFFICIENT).toBeGreaterThan(Math.min(...sheets));
    expect(CELL_TEMPERATURE_COEFFICIENT).toBeLessThan(Math.max(...sheets));
  });

  it('is 0.607 in low orbit, 0.632 in medium and 0.633 in geostationary orbit', () => {
    // The products the brief prints. Tolerance: half a unit of the third digit.
    expect(Math.abs(inherentDegradation({ orbit: 'leo' }) - 0.607)).toBeLessThanOrEqual(0.0005);
    expect(Math.abs(inherentDegradation({ orbit: 'meo' }) - 0.632)).toBeLessThanOrEqual(0.0005);
    expect(Math.abs(inherentDegradation({ orbit: 'geo' }) - 0.633)).toBeLessThanOrEqual(0.0005);
  });

  it('is packing × assembly × (1 + c·(T − 28 °C)), with a satellite’s own figures where it has them', () => {
    // A closed identity: 1e-9 relative. The temperatures are written out: 42, 26 and 25 K above the data sheets' 28 °C.
    const above = { leo: 42, meo: 26, geo: 25 };
    for (const orbit of CLASSES) {
      expect(off(inherentDegradation({ orbit }), 0.74 * ARRAY_ASSEMBLY * (1 - 0.0023 * above[orbit])), orbit).toBeLessThan(EXACT);
      // the area of the cells alone has a packing of 1, and cells at 28 °C lose nothing to heat
      expect(off(inherentDegradation({ orbit, packing: 1 }), ARRAY_ASSEMBLY * (1 - 0.0023 * above[orbit])), orbit).toBeLessThan(EXACT);
      expect(off(inherentDegradation({ orbit, temperature: 28 }), 0.74 * ARRAY_ASSEMBLY), orbit).toBeLessThan(EXACT);
      // colder than 28 °C a cell gives more
      expect(off(inherentDegradation({ orbit, temperature: 0 }), 0.74 * ARRAY_ASSEMBLY * (1 + 0.0023 * 28)), orbit).toBeLessThan(EXACT);
    }
    // Sentinel-2's area laid with cells. Galileo's own: 7.76 m² of cells on 10.82 m² and 61.5 °C. Silicon in low orbit:
    // −0.46 % per K (brief 4.4).
    expect(off(inherentDegradation({ orbit: 'leo', packing: LAID_PACKING }), 0.9 * ARRAY_ASSEMBLY * (1 - 0.0023 * 42))).toBeLessThan(EXACT);
    expect(off(inherentDegradation({ orbit: 'meo', packing: 0.717, temperature: 61.5 }), 0.717 * ARRAY_ASSEMBLY * (1 - 0.0023 * 33.5))).toBeLessThan(EXACT);
    expect(off(inherentDegradation({ orbit: 'leo', coefficient: -0.0046 }), 0.74 * ARRAY_ASSEMBLY * (1 - 0.0046 * 42))).toBeLessThan(EXACT);
  });
});

// ─── 3.2 ────────────────────────────────────────────────────────────────────

/** The cells' remaining factor at the fluences the brief prints, 1-MeV electrons per cm². */
const REMAINING: readonly (readonly [number, number])[] = [[3e13, 0.99], [1e14, 0.952], [5e14, 0.903], [1e15, 0.863], [1e16, 0.633]];

describe('the output left at the end of life (brief 3.2)', () => {
  it('has the cells’ remaining factor at the printed fluences', () => {
    // Printed values: 1e-9 relative.
    expect(cellsRemaining(0)).toBe(1);
    for (const [fluence, rf] of REMAINING) expect(off(cellsRemaining(fluence), rf), fluence.toExponential()).toBeLessThan(EXACT);
  });

  it('is the mean of the three data sheets that print it', () => {
    // ZTJ p. 2 alone prints 3e13: 0.99. Then AZUR 3G30 p. 2, ZTJ p. 2 and XTJ Prime p. 1 (its AIAA column). AZUR does
    // not print 1e14: it is read between the sheet's 0.96 at 5e13 and 0.95 at 2.5e14, linear in the logarithm.
    // Tolerance: half a unit of the third digit, to which the brief rounds the means.
    const azur1e14 = 0.96 - 0.01 * (Math.log(2) / Math.log(5));
    const sheets: [number, number[]][] = [
      [3e13, [0.99]], [1e14, [azur1e14, 0.96, 0.94]], [5e14, [0.93, 0.9, 0.88]], [1e15, [0.89, 0.85, 0.85]], [1e16, [0.63, 0.62, 0.65]],
    ];
    for (const [fluence, rf] of sheets) {
      const mean = rf.reduce((a, b) => a + b, 0) / rf.length;
      expect(Math.abs(cellsRemaining(fluence) - mean), fluence.toExponential()).toBeLessThanOrEqual(0.0005);
    }
  });

  it('is linear from no fluence to the first point, then linear in the logarithm, then level', () => {
    // Closed identities: 1e-9 relative. Below 3e13 a third of the fluence has done a third of the damage.
    expect(off(cellsRemaining(1.5e13), 0.995)).toBeLessThan(EXACT);
    expect(off(cellsRemaining(1e13), 1 - 0.01 / 3)).toBeLessThan(EXACT);
    for (let k = 1; k < REMAINING.length; k++) {
      const [f0, r0] = REMAINING[k - 1], [f1, r1] = REMAINING[k];
      // the geometric mean of two fluences is the arithmetic mean of their factors, and so on along the segment
      for (const w of [0.1, 0.5, 0.75]) {
        expect(off(cellsRemaining(f0 ** (1 - w) * f1 ** w), (1 - w) * r0 + w * r1), `${f0} to ${f1}, ${w}`).toBeLessThan(EXACT);
      }
    }
    expect(off(cellsRemaining(2e16), 0.633)).toBeLessThan(EXACT);
    expect(off(cellsRemaining(1e18), 0.633)).toBeLessThan(EXACT);
  });

  it('counts a year’s fluence by orbit', () => {
    // Spectrolab's XTJ Prime sheet, p. 1: "1e14 (10-yr LEO)" and "1e15 (15-yr GEO)". Medium orbit: 4.7e14 in ten years
    // (Aerospace 2025, 12, 633). Tolerance: 0.1 %, the third digit of 6.67e13.
    expect(off(FLUENCE_PER_YEAR.leo, 1e14 / 10)).toBeLessThanOrEqual(1e-3);
    expect(off(FLUENCE_PER_YEAR.meo, 4.7e14 / 10)).toBeLessThanOrEqual(1e-3);
    expect(off(FLUENCE_PER_YEAR.geo, 1e15 / 15)).toBeLessThanOrEqual(1e-3);
  });

  it('is the cells, ultraviolet, contamination, micrometeorites and thermal cycling, multiplied', () => {
    // Landis and Bailey p. 2: ultraviolet −1.7 %, contamination −1 %, micrometeorites −1 %, thermal cycling −0.25 % a
    // year. A closed identity: 1e-9 relative.
    for (const orbit of CLASSES) {
      for (const years of [0.5, 1, 3, 5, 7.25, 12, 15, 25]) {
        const l = cellsRemaining(FLUENCE_PER_YEAR[orbit] * years) * 0.983 * 0.99 * 0.99 * 0.9975 ** years;
        expect(off(arrayLife(orbit, years), l), `${orbit}, ${years} years`).toBeLessThan(EXACT);
      }
    }
  });

  it('comes to these figures, worked by hand', () => {
    // GOES-R: 15 years at 1e15, 0.863 × 0.963438 × 0.963148 = 0.8008. SMAP: 3 years at 3e13, 0.99 × 0.963438 × 0.992519
    // = 0.9467. Galileo: 12 years at 5.64e14, whose factor is 0.903 − 0.040·ln(1.128)/ln 2 = 0.89605, × 0.963438 ×
    // 0.970408 = 0.8377. A low orbit for 10 years: 0.952 × 0.963438 × 0.975281 = 0.8945. Tolerance: 0.0001, the last digit.
    expect(Math.abs(arrayLife('geo', 15) - 0.8008)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(arrayLife('leo', 3) - 0.9467)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(arrayLife('meo', 12) - 0.8377)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(arrayLife('leo', 10) - 0.8945)).toBeLessThanOrEqual(1e-4);
  });

  it('gives the yearly loss whose years multiply back to it', () => {
    // (1 − d)^years = L, a closed identity: 1e-9 relative. "0.9 to 2.0 % a year over the lives of these satellites"
    // (brief 2): SMAP's 3 years to GSAT-10's 15, to the digit printed.
    for (const orbit of CLASSES) {
      for (const years of [0.5, 1, 3, 5, 7.25, 12, 15, 25]) {
        const d = arrayLossPerYear(orbit, years);
        expect(off((1 - d) ** years, arrayLife(orbit, years)), `${orbit}, ${years} years`).toBeLessThan(EXACT);
      }
    }
    for (const [orbit, years] of [['leo', 3], ['leo', 7.25], ['meo', 12], ['geo', 15]] as const) {
      const d = arrayLossPerYear(orbit, years);
      expect(d, `${orbit}, ${years} years`).toBeGreaterThanOrEqual(0.0085);
      expect(d, `${orbit}, ${years} years`).toBeLessThanOrEqual(0.0205);
    }
  });

  it('takes the yearly loss of half a year for any shorter life', () => {
    // The ultraviolet, contamination and micrometeorites are the whole life's, however short: spread over days they
    // would be nearly all the output a year. Exactly the same number, for no life at all too.
    for (const orbit of CLASSES) {
      const half = arrayLossPerYear(orbit, 0.5);
      expect(off(half, 1 - arrayLife(orbit, 0.5) ** 2), orbit).toBeLessThan(EXACT);
      for (const years of [0, 0.01, 0.25, 0.4999]) expect(off(arrayLossPerYear(orbit, years), half), `${orbit}, ${years} years`).toBeLessThan(EXACT);
      expect(arrayLossPerYear(orbit, 0.6), orbit).toBeLessThan(half);
    }
  });
});

// ─── 3.3 ────────────────────────────────────────────────────────────────────

type V = readonly [number, number, number];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sum = (p: number, a: V, q: number, b: V): V => [p * a[0] + q * b[0], p * a[1] + q * b[1], p * a[2] + q * b[2]];
const ALONG_ORBIT: V = [0, 1, 0]; // perpendicular to the Sun in the simulation's axes

/** Points a simulated revolution is walked in. */
const POINTS = 7200;
/** Cells round the simulated drum. */
const DRUM = 360;

/**
 * The normals of each mount's cells for a Sun in the direction `sun`, as a function of `phi`, the angle in rad past orbit
 * noon. The axes: the orbit's normal is z, and the Sun stands over x, β above the plane.
 */
const NORMALS: Record<(typeof MOUNTS)[number], (sun: V, side: number) => (phi: number) => readonly V[]> = {
  // turned to the Sun whatever the body does
  tracking: (sun) => () => [sun],
  // on a body that keeps its base to the Earth, a drive about the orbit's normal that turns back by phi: once a revolution
  oneAxis: () => (phi) => {
    const up: V = [Math.cos(phi), Math.sin(phi), 0], ahead: V = [-Math.sin(phi), Math.cos(phi), 0];
    return [sum(Math.cos(-phi), up, Math.sin(-phi), ahead)];
  },
  // fixed, square to the orbit
  sunSide: (_sun, side) => () => [[0, 0, side]],
  // a face held toward the Sun, 23.5° off it
  body: (sun) => () => [sum(Math.cos(23.5 * DEG), sun, Math.sin(23.5 * DEG), ALONG_ORBIT)],
  // the face that looks away from the Earth
  zenith: () => (phi) => [[Math.cos(phi), Math.sin(phi), 0]],
  // cells all round a drum whose axis is 23.5° short of square to the Sun
  spinner: (sun) => {
    const c = Math.cos(23.5 * DEG), s = Math.sin(23.5 * DEG);
    const facing = sum(c, sun, -s, ALONG_ORBIT), axis = sum(s, sun, c, ALONG_ORBIT);
    const across: V = [
      axis[1] * facing[2] - axis[2] * facing[1], axis[2] * facing[0] - axis[0] * facing[2], axis[0] * facing[1] - axis[1] * facing[0],
    ];
    const drum = Array.from({ length: DRUM }, (_, j) => {
      const psi = (2 * Math.PI * (j + 0.5)) / DRUM;
      return sum(Math.cos(psi), facing, Math.sin(psi), across);
    });
    return () => drum;
  },
};

/** Whether a satellite on a circle of radius `r`, `phi` past orbit noon, is outside the Earth's cylindrical shadow. */
function lit(r: number, phi: number, sun: V): boolean {
  const p: V = [r * Math.cos(phi), r * Math.sin(phi), 0], along = dot(p, sun);
  if (along >= 0) return true;
  const across = sum(1, p, -along, sun);
  return Math.hypot(...across) > R_EARTH;
}

/** A revolution at altitude `h` and β: the share of it that is lit, and the mean over that part of the cosine on the cells, never negative. */
function revolution(mount: (typeof MOUNTS)[number], h: number, beta: number, side = 1): { daylight: number; k: number } {
  const sun: V = [Math.cos(beta), 0, Math.sin(beta)], normalsAt = NORMALS[mount](sun, side);
  let count = 0, total = 0;
  for (let i = 0; i < POINTS; i++) {
    const phi = (2 * Math.PI * (i + 0.5)) / POINTS;
    if (!lit(R_EARTH + h, phi, sun)) continue;
    const normals = normalsAt(phi);
    let cos = 0;
    for (const n of normals) cos += Math.max(0, dot(n, sun));
    count++;
    total += cos / normals.length;
  }
  return { daylight: count / POINTS, k: total / count };
}

describe('what a mount gets of the Sun (brief 3.3)', () => {
  // altitude km, β °: both sides of the plane, with and without an eclipse, low, medium and geostationary
  const CASES: readonly (readonly [number, number])[] = [
    [400, 0], [530, 0], [530, 35], [786, 22], [786, -22], [685, 58.4], [685, -80], [1400, 40], [23222, 0], [23222, -60], [35786, 0], [35786, 8],
    [35786, 23.44], [35786, -23.44],
  ];

  it('is the mean over the lit part of a simulated revolution, for every mount', () => {
    // POINTS steps a revolution, a cylindrical shadow of radius R_EARTH, and the daylight the simulation itself counts.
    // Tolerance on k: 1e-4, for steps of 0.05° in the orbit and 1° round the drum. The simulated daylight against the
    // closed form that tests/eclipse.test.ts holds to SMAD's table: two steps, one for each edge of the shadow.
    for (const mount of MOUNTS) {
      for (const [km, deg] of CASES) {
        for (const side of mount === 'sunSide' ? ([1, -1] as const) : ([1] as const)) {
          const { daylight, k } = revolution(mount, km * 1e3, deg * DEG, side);
          const label = `${mount}, ${km} km, β ${deg}°, side ${side}`;
          expect(Math.abs(daylight - (1 - eclipseFraction(km * 1e3, deg * DEG))), label).toBeLessThanOrEqual(2 / POINTS);
          expect(Math.abs(sunOnMount(mount, deg * DEG, daylight, side) - k), label).toBeLessThanOrEqual(1e-4);
        }
      }
    }
  });

  it('is these closed forms', () => {
    // Identities of the brief's table: 1e-9 relative.
    for (const deg of [0, 5, 22, -22, 58.4, -80]) {
      for (const daylight of [0.6, 0.65, 1]) {
        const beta = deg * DEG, label = `β ${deg}°, daylight ${daylight}`;
        expect(off(sunOnMount('tracking', beta, daylight), 1), label).toBeLessThan(EXACT);
        expect(off(sunOnMount('oneAxis', beta, daylight), Math.cos(beta)), label).toBeLessThan(EXACT);
        expect(off(sunOnMount('body', beta, daylight), Math.cos(23.5 * DEG)), label).toBeLessThan(EXACT);
        expect(off(sunOnMount('spinner', beta, daylight), Math.cos(23.5 * DEG) / Math.PI), label).toBeLessThan(EXACT);
        expect(off(sunOnMount('zenith', beta, daylight), Math.cos(beta) / (Math.PI * daylight)), label).toBeLessThan(EXACT);
        if (deg !== 0) expect(off(sunOnMount('sunSide', beta, daylight, deg > 0 ? 1 : -1), Math.abs(Math.sin(beta))), label).toBeLessThan(EXACT);
      }
    }
    // the side is +1 unless it is given
    expect(sunOnMount('sunSide', 40 * DEG, 1)).toBe(sunOnMount('sunSide', 40 * DEG, 1, 1));
  });

  it('is never negative, and is given before the floor of 0.1', () => {
    // A wing square to the orbit with the Sun behind it gets nothing. MIN_SUN is applied by whoever sizes the array.
    expect(MIN_SUN).toBe(0.1);
    expect(Math.abs(sunOnMount('sunSide', -40 * DEG, 0.9, 1))).toBeLessThan(1e-12);
    expect(Math.abs(sunOnMount('sunSide', 40 * DEG, 0.9, -1))).toBeLessThan(1e-12);
    expect(off(sunOnMount('sunSide', 2 * DEG, 0.63), Math.sin(2 * DEG))).toBeLessThan(EXACT);
    expect(off(sunOnMount('oneAxis', 88 * DEG, 1), Math.cos(88 * DEG))).toBeLessThan(EXACT);
  });

  it('agrees with the two figures NAPA-2’s builder gives, 25 W at the peak and 8.0 W over the orbit', () => {
    // Brief 3.6. Over the whole revolution, shadow included, a zenith face makes k × daylight of its peak: 25/π = 7.96 W
    // at β = 0. Tolerance: ±0.05 W, half of the paper's last digit.
    const daylight = 1 - eclipseFraction(530e3, 0);
    expect(Math.abs(25 * sunOnMount('zenith', 0, daylight) * daylight - 8.0)).toBeLessThanOrEqual(0.05);
  });

  it('refuses a mount it does not know', () => {
    // As arrayArea does (tests/power.test.ts): a design read from a file could name anything.
    expect(() => sunOnMount('kite' as never, 0, 0.6)).toThrow(RangeError);
    expect(() => sunOnMount('toString' as never, 0, 0.6)).toThrow(RangeError);
  });
});

// ─── 3.5 ────────────────────────────────────────────────────────────────────

describe('the battery behind a zenith array (brief 3.5)', () => {
  /** The battery's share of the loads over a revolution, added up over `n` steps: all of the load in shadow, and by day what the array is short of. */
  function addedUp(noon: number, dayLoad: number, eclipseLoad: number, dark: number, n = 36_000): number {
    let total = 0;
    for (let i = 0; i < n; i++) {
      const phi = 2 * Math.PI * ((i + 0.5) / n - 0.5); // 0 at noon, the shadow centred on ±π
      const inShadow = Math.abs(phi) > Math.PI * (1 - dark);
      total += inShadow ? eclipseLoad : Math.max(0, dayLoad - noon * Math.max(0, Math.cos(phi)));
    }
    return total / n;
  }

  it('gives what the array is short of, added up over a revolution', () => {
    // 36 000 steps, with shadows that end on a step. Tolerance: 1e-6 relative (the steps' own error is about 1e-8).
    const LOADS: [string, number, number][] = [
      ['the same load all round', 8, 8], ['the payload resting in the shadow', 8, 5], ['more in the shadow', 3, 11], ['nothing in the shadow', 8, 0],
      ['nothing by day', 0, 6],
    ];
    for (const [name, dayLoad, eclipseLoad] of LOADS) {
      for (const dark of [0, 0.05, 0.36, 0.38]) {
        // at noon far above the day's load, just above it, equal to it, below it, and nothing at all
        for (const noon of [60, 25, 8.1, 8, 5, 0]) {
          const label = `${name}, dark ${dark}, noon ${noon} W`;
          const simulated = addedUp(noon, dayLoad, eclipseLoad, dark);
          const answer = zenithBattery({ noon, dayLoad, eclipseLoad, dark });
          expect(Math.abs(answer - simulated), label).toBeLessThanOrEqual(1e-6 * (dayLoad + eclipseLoad));
        }
      }
    }
  });

  it('is the brief’s formula, by hand', () => {
    // p = 16 W, D = 8 W: φ0 = 60°, so with N = 5 W and f_e = 0.36 the answer is 5·0.36 + 8·(0.64 − 1/3) − 16·(1 − √3/2)/π.
    // Noon below the load (φ0 = 0): 5·0.36 + 8·0.64 − 6/π. Closed identities: 1e-9 relative.
    const high = 5 * 0.36 + 8 * (0.64 - 1 / 3) - (16 * (1 - Math.sqrt(3) / 2)) / Math.PI;
    expect(off(zenithBattery({ noon: 16, dayLoad: 8, eclipseLoad: 5, dark: 0.36 }), high)).toBeLessThan(EXACT);
    expect(off(zenithBattery({ noon: 6, dayLoad: 8, eclipseLoad: 5, dark: 0.36 }), 5 * 0.36 + 8 * 0.64 - 6 / Math.PI)).toBeLessThan(EXACT);
  });

  it('is 0, and finite, where nothing is drawn', () => {
    // 0 W at noon over a load of 0 W is 0/0 in the formula's arccosine: the answer is still no energy.
    for (const noon of [0, 25]) {
      for (const dark of [0, 0.36]) expect(Math.abs(zenithBattery({ noon, dayLoad: 0, eclipseLoad: 0, dark }))).toBeLessThan(1e-12);
    }
  });
});

// ─── 3.4 ────────────────────────────────────────────────────────────────────

interface Day { jd: number; beta: number; eclipse: number; period: number; flux: number }
interface Loads { dayLoad: number; eclipseLoad: number; Xd: number; Xe: number }

/** A year of days on a circular orbit, one eclipse a day by the closed form at that day's β. */
function yearOf(o: Orbit, days = 365): Day[] {
  const period = orbitFacts(o, true).nodalPeriod;
  return Array.from({ length: days }, (_, d) => {
    const jd = JD0 + d, beta = betaAngle(o, jd, true);
    return { jd, beta, eclipse: eclipseFraction(o.a - R_EARTH, beta) * period, period, flux: solarFlux(jd) };
  });
}

/** k from the brief's table, written again here; the simulation above holds these forms. */
function sunRef(mount: ArrayMount, day: Day, side: number): number {
  const c = Math.cos(day.beta), away = Math.cos(23.5 * DEG);
  switch (mount) {
    case 'tracking': return 1;
    case 'oneAxis': return c;
    case 'sunSide': return Math.max(0, side * Math.sin(day.beta));
    case 'body': return away;
    case 'spinner': return away / Math.PI;
    case 'zenith': return (c * day.period) / (Math.PI * (day.period - day.eclipse));
    default: throw new Error(mount);
  }
}

/**
 * The array's mean power over the daylight, W. A zenith array's is found by bisection on the energy that goes round: the
 * mean the regulator passes on, p/π, is what the loads take of it plus what the battery is charged with, E_b·X_d/X_e.
 */
function powerRef(mount: ArrayMount, day: Day, l: Loads): number {
  const dark = day.eclipse / day.period;
  if (mount !== 'zenith') return (l.eclipseLoad * dark / l.Xe + l.dayLoad * (1 - dark) / l.Xd) / (1 - dark);
  const all = l.eclipseLoad * dark + l.dayLoad * (1 - dark);
  const battery = (p: number): number => {
    const phi0 = p > l.dayLoad ? Math.acos(l.dayLoad / p) : 0;
    return l.eclipseLoad * dark + l.dayLoad * (1 - dark - phi0 / Math.PI) - (p * (1 - Math.sin(phi0))) / Math.PI;
  };
  let lo = 0, hi = 100 * (l.dayLoad + l.eclipseLoad) / l.Xe;
  for (let i = 0; i < 200; i++) {
    const p = (lo + hi) / 2, b = battery(p);
    if (p / Math.PI < all - b + (b * l.Xd) / l.Xe) lo = p;
    else hi = p;
  }
  return (lo + hi) / 2 / (Math.PI * l.Xd * (1 - dark));
}

/** SMAD's direct energy transfer pair, a 28 % cell, and a life's loss for the class of orbit. */
const HARDWARE = { Xd: 0.85, Xe: 0.65, cellEff: 0.28, Id: 0.607, degPerYear: 0.0129, years: 7.25 };
const LOADS: readonly { dayLoad: number; eclipseLoad: number }[] = [
  { dayLoad: 1000, eclipseLoad: 1000 }, { dayLoad: 1000, eclipseLoad: 400 }, { dayLoad: 300, eclipseLoad: 1400 },
];
const ORBITS: readonly (readonly [string, Orbit])[] = [
  ['Sentinel-2', SENTINEL2], ['SMAP', SMAP], ['NAPA-2', NAPA2], ['the ISS', circle(408e3, 51.6, 0)], ['Galileo', GALILEO], ['geostationary', GEO],
];
const YEARS = new Map(ORBITS.map(([name, o]) => [name, yearOf(o)] as const));

describe('the day the array is sized on (brief 3.4)', () => {
  it('is the day of the year that asks the most of it, for every mount', () => {
    // Every day tried here with the formulas written again above: the largest P_sa/(S·k), k no less than 0.1. The
    // answer's day asks as much as the hardest one, and its power is that day's. Tolerance: 1e-9 relative, and 1e-6 for
    // a zenith array, whose power and battery are solved together by steps the brief does not fix.
    for (const [name, days] of YEARS) {
      const northern = days.filter((d) => d.beta > 0).length;
      const side = northern * 2 > days.length ? 1 : -1;
      for (const mount of MOUNTS) {
        for (const loads of LOADS) {
          const label = `${name}, ${mount}, ${loads.dayLoad} and ${loads.eclipseLoad} W`;
          const input = { ...HARDWARE, ...loads, mount }, bound = mount === 'zenith' ? 1e-6 : EXACT;
          const asked = (d: Day): number => powerRef(mount, d, input) / (d.flux * Math.max(0.1, sunRef(mount, d, side)));
          const a = sizeArrayOverYear(days, input);
          const day = days.find((d) => d.jd === a.day.jd);
          expect(day, label).toBeDefined();
          expect(off(asked(day!), Math.max(...days.map(asked))), label).toBeLessThanOrEqual(bound);
          expect(off(a.power, powerRef(mount, day!, input)), label).toBeLessThanOrEqual(bound);
          // k is what the array was sized with: floored
          const raw = sunRef(mount, day!, side);
          expect(off(a.k, Math.max(0.1, raw)), label).toBeLessThan(EXACT);
          if (mount === 'sunSide') expect(a.side, label).toBe(side);
          // unfit when any day of the year is under the floor, also one that asks less of the array than another does
          // (the shadow can ask for more than a k held at 0.1); the day it names is the one with the least of the Sun
          const suns = days.map((d) => sunRef(mount, d, side)), least = Math.min(...suns);
          expect(a.unfit, label).toBe(least < 0.1);
          expect(Math.abs(sunRef(mount, a.darkest, side) - least), label).toBeLessThan(EXACT);
        }
      }
    }
  });

  it('gives the area its own answers make', () => {
    // P_sa = S·η·A·I_d·k·(1 − d)^years, a closed identity in the answer's own day, k and power: 1e-9 relative.
    const { cellEff, Id, degPerYear, years } = HARDWARE;
    for (const [name, days] of YEARS) {
      for (const mount of MOUNTS) {
        const a = sizeArrayOverYear(days, { ...HARDWARE, dayLoad: 1000, eclipseLoad: 700, mount });
        const label = `${name}, ${mount}`;
        expect(off(a.array.area * a.day.flux * cellEff * Id * a.k * (1 - degPerYear) ** years, a.power), label).toBeLessThan(EXACT);
        expect(off(a.array.lifeFactor, (1 - degPerYear) ** years), label).toBeLessThan(EXACT);
      }
    }
  });

  it('is today’s rule where the brief keeps it: a tracking, a body-mounted and a spinning array on one day', () => {
    // arrayPowerRequired and arrayArea do not change (brief 3.7), and `body` and `spinner` are "as today": one day of a
    // low orbit through the old pair of functions and through the new one. Closed identities: 1e-9 relative.
    const day: Day = { jd: JD0, beta: 20 * DEG, eclipse: 2100, period: 6000, flux: SOLAR_FLUX_1AU };
    const loads = { dayLoad: 1000, eclipseLoad: 700 };
    const { Xd, Xe, cellEff, Id, degPerYear, years } = HARDWARE;
    const Psa = arrayPowerRequired({ ...loads, Td: 3900, Te: 2100, Xd, Xe });
    for (const mount of ['tracking', 'body', 'spinner'] as const) {
      const today = arrayArea({ Psa, flux: SOLAR_FLUX_1AU, cellEff, Id, sunAngle: mount === 'tracking' ? 0 : WORST_SUN_ANGLE, degPerYear, years, mount });
      const a = sizeArrayOverYear([day], { ...HARDWARE, ...loads, mount });
      expect(off(a.power, Psa), mount).toBeLessThan(EXACT);
      expect(off(a.array.area, today.area), mount).toBeLessThan(EXACT);
      expect(a.unfit, mount).toBeFalsy();
    }
  });

  it('with the rule’s own yearly loss is the array that still gives its power at the end of life', () => {
    // With d = arrayLossPerYear the factor left is L (brief 3.2). A closed identity: 1e-9 relative.
    for (const [orbit, name, years] of [['leo', 'SMAP', 3], ['meo', 'Galileo', 12], ['geo', 'geostationary', 15]] as const) {
      const Id = inherentDegradation({ orbit }), days = YEARS.get(name)!;
      const a = sizeArrayOverYear(days, { ...HARDWARE, dayLoad: 1500, eclipseLoad: 1500, Id, degPerYear: arrayLossPerYear(orbit, years), years, mount: 'tracking' });
      expect(off(a.array.area * a.day.flux * 0.28 * Id * arrayLife(orbit, years), a.power), name).toBeLessThan(EXACT);
    }
  });

  it('for a one-axis wing in geostationary orbit is near the June solstice, for one that follows the Sun in the eclipses of September', () => {
    // One constant load. The one-axis wing: JPL SP 43-38 p. 9.10-6 gives the angle as the Sun's declination, 23.44° at the
    // solstice. cos δ is flat there and the Sun is farthest two weeks later, which moves the day by about two days:
    // within 5 days of 21 June 14:11 UTC, k within 0.001 of cos 23.44°, and no eclipse. The Sun is 3.3 % nearer in
    // December, so that solstice asks less. A wing with the full Sun has its day in an eclipse season instead, the
    // September one, the farther from the Sun of the two: within 10 days of 23 September 06:02 UTC.
    const loads = { dayLoad: 4000, eclipseLoad: 4000 }, days = YEARS.get('geostationary')!;
    const june = julianDate(new Date(Date.UTC(2027, 5, 21, 14, 11))), september = julianDate(new Date(Date.UTC(2027, 8, 23, 6, 2)));
    const oneAxis = sizeArrayOverYear(days, { ...HARDWARE, ...loads, mount: 'oneAxis' });
    expect(Math.abs(oneAxis.day.jd - june)).toBeLessThanOrEqual(5);
    expect(oneAxis.day.eclipse).toBe(0);
    expect(Math.abs(oneAxis.k - Math.cos(23.44 * DEG))).toBeLessThanOrEqual(0.001);
    expect(oneAxis.unfit).toBeFalsy();
    const tracking = sizeArrayOverYear(days, { ...HARDWARE, ...loads, mount: 'tracking' });
    expect(Math.abs(tracking.day.jd - september)).toBeLessThanOrEqual(10);
    expect(tracking.day.eclipse).toBeGreaterThan(3600);
  });

  it('puts a sun-side wing on the side the Sun is on for most of the year', () => {
    // SMAP's Sun is north of the plane all year (an ascending node at 18:00 on a retrograde orbit has β above 58°); with
    // the node at 06:00 it is south. The mirror image of a year has the same array. Closed identity: 1e-9 relative.
    const north = YEARS.get('SMAP')!, south = north.map((d) => ({ ...d, beta: -d.beta }));
    expect(Math.min(...north.map((d) => d.beta)) / DEG).toBeGreaterThan(55);
    const input = { ...HARDWARE, dayLoad: 500, eclipseLoad: 500, mount: 'sunSide' as const };
    const a = sizeArrayOverYear(north, input), b = sizeArrayOverYear(south, input);
    expect(a.side).toBe(1);
    expect(b.side).toBe(-1);
    expect(a.unfit).toBeFalsy();
    expect(b.unfit).toBeFalsy();
    expect(b.day.jd).toBe(a.day.jd);
    expect(off(b.array.area, a.array.area)).toBeLessThan(EXACT);
    // "most of the year" counts days: 200 with the Sun 10° north and 165 with it 60° south make a wing that looks
    // north, and one that does not suit its orbit, since the Sun is behind it for those 165
    const mixed = north.map((d, n) => ({ ...d, beta: (n < 200 ? 10 : -60) * DEG }));
    const c = sizeArrayOverYear(mixed, input);
    expect(c.side).toBe(1);
    expect(c.unfit).toBeTruthy();
  });

  it('marks a mount that does not suit its orbit, and still answers', () => {
    // Brief 3.3: k is held at 0.1. A sun-side wing on the ISS's orbit, where β passes through 0 every month; a one-axis
    // wing on SMAP's, where the Sun stands within 6° of the orbit's own axis in some weeks. The day it names is one of
    // those, its k is the floor, and every number is finite. Closed identities: 1e-9 relative.
    for (const [name, mount] of [['the ISS', 'sunSide'], ['SMAP', 'oneAxis'], ['SMAP', 'zenith']] as const) {
      const days = YEARS.get(name)!, a = sizeArrayOverYear(days, { ...HARDWARE, dayLoad: 500, eclipseLoad: 500, mount });
      const label = `${name}, ${mount}`;
      expect(a.unfit, label).toBeTruthy();
      expect(off(a.k, 0.1), label).toBeLessThan(EXACT);
      expect(sunOnMount(mount, a.day.beta, 1 - a.day.eclipse / a.day.period, a.side), label).toBeLessThan(0.1);
      for (const x of [a.power, a.array.area, a.array.pBol, a.array.pEol, a.array.lifeFactor]) {
        expect(Number.isFinite(x), label).toBe(true);
        expect(x, label).toBeGreaterThan(0);
      }
      expect(off(a.array.area, a.power / (a.day.flux * 0.28 * 0.607 * 0.1 * (1 - 0.0129) ** 7.25)), label).toBeLessThan(EXACT);
    }
    // a day under the floor is found also when the array is sized on another: k = 0.05 all in sunlight asks for less than
    // k = 0.11 with a third of the revolution in shadow, since the floor counts the first as 0.1
    const [dark, shaded] = [0.05, 0.11].map((k, n) => ({ jd: 2461000.5 + n, beta: Math.acos(k), eclipse: n * 1800, period: 5400, flux: 1361 }));
    const two = sizeArrayOverYear([shaded, dark], { ...HARDWARE, dayLoad: 500, eclipseLoad: 500, mount: 'oneAxis' });
    expect([two.day.jd, two.unfit, two.darkest.jd]).toEqual([shaded.jd, true, dark.jd]);
    // the same orbits with a mount that suits them
    expect(sizeArrayOverYear(YEARS.get('the ISS')!, { ...HARDWARE, dayLoad: 500, eclipseLoad: 500, mount: 'tracking' }).unfit).toBeFalsy();
    expect(sizeArrayOverYear(YEARS.get('SMAP')!, { ...HARDWARE, dayLoad: 500, eclipseLoad: 500, mount: 'sunSide' }).unfit).toBeFalsy();
  });

  it('asks for no array where nothing is drawn', () => {
    // Loads of 0 W: an area of 0 and every number finite, in years with an eclipse on every day, on some and on few.
    for (const name of ['Sentinel-2', 'SMAP', 'the ISS', 'geostationary']) {
      for (const mount of MOUNTS) {
        const a = sizeArrayOverYear(YEARS.get(name)!, { ...HARDWARE, dayLoad: 0, eclipseLoad: 0, mount });
        const label = `${name}, ${mount}`;
        expect(Math.abs(a.power), label).toBeLessThan(1e-12);
        expect(Math.abs(a.array.area), label).toBeLessThan(1e-12);
        for (const x of [a.k, a.day.jd, a.day.beta, a.day.flux, a.array.pBol, a.array.pEol, a.array.lifeFactor]) expect(Number.isFinite(x), label).toBe(true);
      }
    }
  });

  it('refuses a mount it does not know', () => {
    expect(() => sizeArrayOverYear(YEARS.get('SMAP')!, { ...HARDWARE, dayLoad: 500, eclipseLoad: 500, mount: 'kite' as never })).toThrow(RangeError);
  });
});

describe('a zenith array and its battery, solved together (briefs 3.3 and 3.5)', () => {
  it('closes the energy of a revolution walked step by step', () => {
    // The array the answer asks for is flown round a real cylinder: its area makes S·η·I_d·L·cos of the Sun's angle at each
    // step. By day the loads take what they can through the regulator (X_d); what is left over, at the array, goes to the
    // battery, which gives X_e of it back. Over the revolution the battery must give back exactly what was drawn from
    // it, the array's mean over the daylight must be P_sa, and zenithBattery must be what was drawn. The eclipse of
    // the day is the simulation's own. Tolerance: 1e-5 relative, for 36 000 steps.
    const n = 36_000;
    const { Xd, Xe, cellEff, Id, degPerYear, years } = HARDWARE;
    for (const [km, deg] of [[530, 0], [530, 35], [786, -22], [685, 68], [35786, 4]]) {
      for (const [dayLoad, eclipseLoad] of [[5, 5], [8, 3], [2, 20], [8, 0], [0, 6]]) {
        const beta = deg * DEG, sun: V = [Math.cos(beta), 0, Math.sin(beta)], topFace = NORMALS.zenith(sun, 1), period = 5700;
        const steps = Array.from({ length: n }, (_, i) => {
          const phi = (2 * Math.PI * (i + 0.5)) / n;
          return { lit: lit(R_EARTH + km * 1e3, phi, sun), cos: Math.max(0, dot(topFace(phi)[0], sun)) };
        });
        const dark = steps.filter((s) => !s.lit).length / n;
        if (dayLoad === 0 && dark === 0) continue; // nothing is drawn: the case above
        const label = `${km} km, β ${deg}°, ${dayLoad} and ${eclipseLoad} W`;
        const day: Day = { jd: JD0, beta, eclipse: dark * period, period, flux: 1340 };
        const a = sizeArrayOverYear([day], { ...HARDWARE, dayLoad, eclipseLoad, mount: 'zenith' });
        expect(a.unfit, label).toBeFalsy();
        const perCos = a.array.area * 1340 * cellEff * Id * (1 - degPerYear) ** years;
        let made = 0, stored = 0, drawn = 0;
        for (const s of steps) {
          if (!s.lit) { drawn += eclipseLoad; continue; }
          const array = perCos * s.cos, taken = Math.min(dayLoad, Xd * array);
          made += array;
          stored += array - taken / Xd;
          drawn += dayLoad - taken;
        }
        expect(off(Xe * stored, drawn), label).toBeLessThanOrEqual(1e-5);
        expect(off(made / (n * (1 - dark)), a.power), label).toBeLessThanOrEqual(1e-5);
        const noon = Xd * perCos * Math.cos(beta);
        expect(off(zenithBattery({ noon, dayLoad, eclipseLoad, dark }), drawn / n), label).toBeLessThanOrEqual(1e-5);
        // the battery carries more than the shadow's load, so the array is larger than the plain rule's
        if (dayLoad > 0) expect(a.power, label).toBeGreaterThan(arrayPowerRequired({ dayLoad, eclipseLoad, Td: period - day.eclipse, Te: day.eclipse, Xd, Xe }));
      }
    }
  });
});

// ─── the daily eclipses ─────────────────────────────────────────────────────

/**
 * The time in the shadow of one of `eclipseYear`'s days, s. The brief calls it `eclipse` in the day that sizes an array and
 * `duration` in the answers of src/orbit/eclipse.ts, and does not say which this list uses: either is read.
 */
function inShadow(sample: object): number {
  const s = sample as { eclipse?: number; duration?: number };
  return s.eclipse ?? s.duration ?? Number.NaN;
}

/** Main's answers (commit 1fdf8023, before eclipseYear): worstEclipse(orbit, JD0, 365), run once and copied. */
const ON_MAIN: readonly { name: string; orbit: Orbit; jd: number; beta: number; fraction: number; duration: number }[] = [
  { name: 'Sentinel-2', orbit: SENTINEL2, jd: 2461561.2143490654, beta: 0.2640284377587076, fraction: 0.3436149597177838, duration: 2076.047671671957 },
  { name: 'SMAP', orbit: SMAP, jd: 2461578.120793469, beta: 1.0199938903212635, fraction: 0.1935024685333608, duration: 1144.5184353925288 },
  { name: 'Galileo', orbit: GALILEO, jd: 2461717.8739014994, beta: -0.0002236152362905336, fraction: 0.06921531487038456, duration: 3507.8866449445486 },
  { name: 'geostationary', orbit: GEO, jd: 2461485.031768909, beta: 0.001278514203955936, fraction: 0.04846001731026241, duration: 4175.0478201229125 },
  { name: 'an ellipse', orbit: ELLIPSE, jd: 2461415.8536692904, beta: 0.03082504815733846, fraction: 0.14191835191514648, duration: 2960.559699444333 },
];

describe('the eclipses of every day of a year (brief 3.4 and 3.8)', () => {
  for (const { name, orbit, jd, beta, fraction, duration } of ON_MAIN) {
    it(`leaves the longest eclipse where it was: ${name}`, () => {
      // worstEclipse now reads the days eclipseYear samples; its answers are main's. Tolerance: 1e-6 relative on the
      // eclipse and its share, 1e-6 day (0.09 s) on the date, and on β what β moves by in that time, 1e-8 rad.
      const w = worstEclipse(orbit, JD0, 365);
      expect(off(w.duration, duration)).toBeLessThanOrEqual(1e-6);
      expect(off(w.fraction, fraction)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(w.jd - jd)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(w.beta - beta)).toBeLessThanOrEqual(1e-8);
    }, 30_000);

    it(`samples a revolution of each day: ${name}`, () => {
      // One revolution a day from the date to a year on, in order and no gap over a day (and the half revolution that a
      // start in the shadow is put off by). The shadow of every fifth day against sampledEclipse on the revolution that
      // starts there, or half a revolution on where that is in the shadow: 0.01 s, as tests/eclipse.test.ts, since each
      // edge is placed to 1 ms. β is somewhere in that revolution. No day is darker than the longest eclipse on main.
      const year = eclipseYear(orbit, JD0, 365);
      const period = orbitFacts(orbit, true).nodalPeriod, half = period / 2 / 86400;
      expect(year.length).toBeGreaterThanOrEqual(365);
      expect(year[0].jd).toBeGreaterThanOrEqual(JD0);
      expect(year[0].jd).toBeLessThanOrEqual(JD0 + half + 1e-6);
      expect(year[year.length - 1].jd).toBeGreaterThanOrEqual(JD0 + 364);
      expect(year[year.length - 1].jd).toBeLessThanOrEqual(JD0 + 365 + half + 1e-6);
      for (let n = 1; n < year.length; n++) {
        expect(year[n].jd).toBeGreaterThan(year[n - 1].jd);
        expect(year[n].jd - year[n - 1].jd).toBeLessThanOrEqual(1 + half + 1e-6);
      }
      expect(Math.max(...year.map(inShadow))).toBeLessThanOrEqual(duration + 0.01);
      for (let n = 0; n < year.length; n += 5) {
        const s = year[n], label = `day ${n}`;
        const start = inSunlight(stateAt(orbit, (s.jd - orbit.jd0) * 86400, true).r, s.jd) ? s.jd : s.jd + half;
        expect(Math.abs(inShadow(s) - sampledEclipse(orbit, start, period / 360).duration), label).toBeLessThanOrEqual(0.01);
        const seen = [s.jd, start, start + half, start + 2 * half].map((t) => betaAngle(orbit, t, true));
        expect(s.beta, label).toBeGreaterThanOrEqual(Math.min(...seen) - 1e-6);
        expect(s.beta, label).toBeLessThanOrEqual(Math.max(...seen) + 1e-6);
      }
    }, 30_000);
  }

  it('sizes the same geostationary wing as the closed form at the same days', () => {
    // Brief 3.4: the bench takes these sampled days, the requirements page the closed form, and one function picks the
    // day for both. The one-axis wing's day has no eclipse, so only the hour of the day parts them: the area within
    // 0.02 %, the days within two. The wing that follows the Sun is sized in an eclipse, 10 s longer when sampled than
    // by the closed form (tests/eclipse.test.ts), of a load on the battery that is 6 % of the array's: within 0.1 %.
    const period = orbitFacts(GEO, true).nodalPeriod, closed = YEARS.get('geostationary')!;
    const sampled: Day[] = eclipseYear(GEO, JD0, 365).map((s) => ({ jd: s.jd, beta: s.beta, eclipse: inShadow(s), period, flux: solarFlux(s.jd) }));
    for (const [mount, bound] of [['oneAxis', 2e-4], ['tracking', 1e-3]] as const) {
      const input = { ...HARDWARE, dayLoad: 4000, eclipseLoad: 4000, mount };
      const a = sizeArrayOverYear(sampled, input), b = sizeArrayOverYear(closed, input);
      expect(off(a.array.area, b.array.area), mount).toBeLessThanOrEqual(bound);
      expect(Math.abs(a.day.jd - b.day.jd), mount).toBeLessThanOrEqual(2);
    }
  }, 30_000);
});
