/**
 * The seven satellites that flew, which the designer starts from (S20 Phase
 * 5, topic 5; docs/development/plan/S20-P5-satellite.md §5):
 * src/data/flown-satellites.ts.
 *
 * Bounds, written here before this file's first run:
 * - PUBLISHED FIGURES, typed here again from the sources and not read from the
 *   file: lift-off mass, fuel, orbit, life, array area and battery, exactly
 *   (GOES-16 to 0.01 kg, as its data book prints the parts of its mass). A
 *   Sun-synchronous design's inclination is worked out from its height, and
 *   is the published one within 0.06°;
 * - WORKED-OUT FIGURES come back to the published ones they stand for: a dish
 *   has the published gain to 0.05 dB and, with its power and line loss, the
 *   published EIRP to 0.1 dB; a station has the published G/T to 0.05 dB/K; a
 *   camera's picture is the published one within 1 % (NAPA-2's from 500 km,
 *   THEOS-2's from its orbit, Sentinel-2's from its orbit within 2 %, its
 *   290 km across too);
 *   NAPA-2's node is 02:06 to 0.05 h;
 * - every number of every design is sourced or a labelled estimate, a source
 *   carries an address or a path in this repository, and every source and
 *   estimate names a field the design has;
 * - I_d and the yearly loss are the array rule's own for the orbit and life;
 * - D-47 (docs/DECISIONS.md), which wants one feasible template for every kind
 *   and a label where one is short: whatever month it starts in, NAPA-2,
 *   Sentinel-2, GOES-16, Galileo and GSAT-10 have array, battery and Δv
 *   enough, and THEOS-2 and SMAP are short of exactly what their texts say:
 *   both of Δv, by under 60 m/s, and SMAP's array by 0 to 5 %. Every one is
 *   tried on twelve dates a month apart;
 * - the brief's B6, B7 and B8 (its §4.5): NAPA-2's mean power at its node of
 *   July 2021 within 20 % of its builder's 8.0 W, its re-entry within 25 % of
 *   its life, and the fuel of a published burn within 5 %.
 */
import { describe, expect, it } from 'vitest';
import { FLOWN_SATELLITES } from '../src/data/flown-satellites';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES, satelliteTemplateById } from '../src/data/satellite-templates';
import { SATELLITE_FIELDS, TEMPLATE_GROUP, TEMPLATE_TEXT, designFigures, designFromTemplate, fieldOrigin, valueAt } from '../src/design/satellite-model';
import { arrayOrbitOf, lossIsRules } from '../src/design/satellite-array';
import { RX_DISH_EFFICIENCY, TX_DISH_EFFICIENCY } from '../src/design/satellite-link';
import { inherentDegradation } from '../src/orbit/power';
import { betaAngle } from '../src/orbit/eclipse';
import { designOrbit } from '../src/design/satellite-handoff';
import { propellantFor } from '../src/orbit/disposal';
import { lifetimeSpacecraft, wetMass } from '../src/design/satellite-area';
import { elementsFromRecord } from '../src/orbit/omm';
import { predictReentry } from '../src/orbit/reentry';
import { measuredActivity, type SolarDaily } from '../src/orbit/solar-activity';
import HISTORY from '../src/data/solar-daily.json';
import { NAPA2 } from '../src/data/napa2';
import { dishGain, groundSampleDistance, swathWidth } from '../src/orbit/applications';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';

const design = (id: string) => designFromTemplate(id, 'x', 'x');
const gainOf = (id: string): number => dishGain(design(id).comms.txAntennaD, design(id).comms.frequency, TX_DISH_EFFICIENCY);

describe('the satellites the designer starts from', () => {
  it('are seven that flew, Thailand\'s first, and the invented seven are kept beside them for what names them', () => {
    expect(SATELLITE_TEMPLATES).toBe(FLOWN_SATELLITES);
    expect(SATELLITE_TEMPLATES.map((t) => [t.id, t.group, t.kind])).toEqual([
      ['rtaf-napa2', 'thai', 'science'], ['gistda-theos2', 'thai', 'earthObs'], ['sentinel2', 'world', 'earthObs'], ['goes16', 'world', 'weather'],
      ['galileo', 'world', 'navigation'], ['gsat10', 'world', 'comsat'], ['smap', 'world', 'science'],
    ]);
    expect(EARLIER_TEMPLATES.map((t) => t.id)).toEqual(['napa2', 'theos2', 'earthObs', 'comsat', 'weather', 'navigation', 'science']);
    for (const t of EARLIER_TEMPLATES) expect(t.group).toBe('earlier');
    for (const t of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) expect(satelliteTemplateById(t.id)).toBe(t);
  });

  it('have the masses, orbits, lives, arrays and batteries their makers publish', () => {
    // lift-off mass and fuel, kg; perigee and apogee, km (null: the geostationary ring); inclination, deg; life, years; array, m²; battery, Wh
    const published: Record<string, [number, number, number | null, number | null, number | null, number, number, number | null]> = {
      'rtaf-napa2': [7.6, 0, 520, 540, 97.5, 3, 0.103, null],
      'gistda-theos2': [455, 30, 621, 621, 97.9, 10, 3.5, null],
      sentinel2: [1144, 133, 786, 786, 98.62, 7.25, 7.2, 87 * 28],
      goes16: [5191.64, 1627.7 + 699.7, null, null, null, 15, 26.62, 2 * 6120],
      galileo: [730, 63, 23_222, 23_222, 56, 12, 2 * 5.41, 3800],
      gsat10: [3400.5, 3400.5 - 1493.5, null, null, null, 15, 6 * 5.36, 2 * 128 * 36],
      smap: [944, 81, 671, 687.8, 98.122, 3, 7.9, 78 * 28],
    };
    expect(Object.keys(published)).toEqual(SATELLITE_TEMPLATES.map((t) => t.id));
    for (const [id, [wet, fuel, perigee, apogee, inclination, life, area, battery]] of Object.entries(published)) {
      const d = design(id), t = satelliteTemplateById(id)!;
      expect(Math.abs(wetMass(d) - wet), `${id} mass`).toBeLessThan(id === 'goes16' ? 0.01 : 1e-9);
      expect(d.propulsion?.propellant ?? 0, `${id} fuel`).toBeCloseTo(fuel, 9);
      if (perigee === null || apogee === null) expect([t.typicalOrbit, t.orbit], id).toEqual(['geo', undefined]);
      else expect([t.orbit!.perigee, t.orbit!.apogee, t.orbit!.inclination], id).toEqual([perigee * 1e3, apogee * 1e3, inclination]);
      // the design's own, which the page shows: J2's for the height where the orbit turns with the Sun
      if (inclination !== null) expect(Math.abs(d.orbit.inclination - inclination), `${id} inclination`).toBeLessThanOrEqual(d.orbit.sso ? 0.06 : 0);
      expect(d.lifeYears, `${id} life`).toBe(life);
      expect(d.power.arrayArea, `${id} array`).toBeCloseTo(area, 9);
      if (battery !== null) expect(d.power.batteryWh, `${id} battery`).toBe(battery);
    }
    // 5 panels of 1.357 × 3.923 m
    expect(5 * 1.357 * 3.923).toBeCloseTo(26.62, 2);
    // NAPA-2's node, from its element set of 25 July 2021
    expect(Math.abs(satelliteTemplateById('rtaf-napa2')!.orbit!.ltan! - (2 + 6 / 60))).toBeLessThanOrEqual(0.05);
  });

  it('work a dish, a station and a camera out so that they give the published gain, G/T and picture', () => {
    for (const [id, gain] of [['rtaf-napa2', 6], ['sentinel2', 4], ['goes16', 33.65], ['galileo', 14.3], ['gsat10', 31], ['smap', 3.5]] as const) expect(Math.abs(gainOf(id) - gain), id).toBeLessThanOrEqual(0.05);
    for (const [id, dbw] of [['goes16', 70.3 - 30], ['galileo', 35.06], ['gsat10', 51.5]] as const) {
      const c = design(id).comms;
      expect(Math.abs(10 * Math.log10(c.txPowerW) - c.lineLoss + gainOf(id) - dbw), id).toBeLessThanOrEqual(0.1);
    }
    for (const [id, gOverT] of [['goes16', 36.5], ['smap', 36.8]] as const) {
      const c = design(id).comms;
      expect(Math.abs(dishGain(c.rxAntennaD!, c.frequency, RX_DISH_EFFICIENCY) - 10 * Math.log10(c.rxNoiseK!) - gOverT), id).toBeLessThanOrEqual(0.05);
    }
    const gsd = (id: string, h: number): number => groundSampleDistance(h, design(id).payload!.pixelPitch, design(id).payload!.focalLength);
    expect(Math.abs(gsd('rtaf-napa2', 500e3) / 5 - 1)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(gsd('gistda-theos2', 621e3) / 0.5 - 1)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(gsd('sentinel2', 786e3) / 10 - 1)).toBeLessThanOrEqual(0.02);
    const swath = (id: string, h: number): number => { const cam = design(id).payload!; return swathWidth(h, 2 * Math.atan((cam.pixels * cam.pixelPitch) / (2 * cam.focalLength)))!; };
    expect(Math.abs(swath('gistda-theos2', 621e3) / 10.3e3 - 1)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(swath('sentinel2', 786e3) / 290e3 - 1)).toBeLessThanOrEqual(0.02);
  });

  it('source or label as an estimate every figure, with nothing left over', () => {
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      for (const { path } of SATELLITE_FIELDS) {
        if (valueAt(d, path) === undefined) continue; // no engine, no camera
        const o = fieldOrigin(d, path);
        expect(o.kind, `${t.id} ${path}`).not.toBe('yours');
        if (o.kind !== 'yours' && o.source !== undefined) expect(o.source, `${t.id} ${path}`).toMatch(/https:\/\/|src\/(data|ui|orbit)\//);
      }
      for (const path of Object.keys(t.sources)) expect(valueAt(d, path), `${t.id} ${path}`).not.toBeUndefined();
      for (const path of t.estimates ?? []) expect(t.sources[path], `${t.id} ${path}`).toBeDefined();
    }
  });

  it('use the array rule\'s own I_d and yearly loss for their orbit and life', () => {
    const packing: Record<string, number | undefined> = { sentinel2: 0.9, galileo: 0.717, smap: 0.8 };
    // Galileo's panels are published at 60 to 63 °C in the sunlight; the others take their orbit's
    const temperature: Record<string, number | undefined> = { galileo: 61.5 };
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      expect(d.power.Id, t.id).toBe(inherentDegradation({ orbit: arrayOrbitOf(d.orbit), packing: packing[t.id], temperature: temperature[t.id] }));
      expect(lossIsRules(d), t.id).toBe(true);
    }
  });

  it('close, one of every kind, and are short of only what their texts say (D-47)', () => {
    const short: Record<string, string[]> = { 'gistda-theos2': ['dv'], smap: ['array', 'dv'] };
    const closing = new Set<string>();
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      for (const jd of Array.from({ length: 12 }, (_, k) => 2461314.5 + (365 / 12) * k)) {
        const { power, dv } = designFigures(d, jd);
        const found = [
          ...(power.margin!.value < 0 ? ['array'] : []),
          ...(power.depth.value > d.power.dod ? ['battery'] : []),
          ...(d.propulsion && dv.margin.value < 0 ? ['dv'] : []),
        ];
        expect(found, `${t.id} on ${jd}`).toEqual(short[t.id] ?? []);
        if (found.includes('dv')) expect(dv.margin.value, t.id).toBeGreaterThan(-60);
        if (found.includes('array')) expect(power.margin!.value, t.id).toBeGreaterThan(-0.05);
      }
      if (!short[t.id]) closing.add(t.kind);
    }
    expect([...closing].sort()).toEqual([...new Set(SATELLITE_TEMPLATES.map((t) => t.kind))].sort());
  }, 300_000); // 84 years of eclipses

  it('give NAPA-2 its builder\'s mean power and its real life (the brief\'s B6 and B7)', () => {
    // B6: 25 W with the Sun straight above, the mean of a revolution 25·cos β/π; the paper has 8.0 W
    const jd = 2459420.5 + 14.38 / 24, orbit = designOrbit({ ...design('rtaf-napa2').orbit, sso: false, ltan: undefined, raan: 334.99, inclination: 97.5 }, jd);
    const mean = (25 * Math.cos(betaAngle(orbit, jd, true))) / Math.PI;
    expect(Math.abs(mean / 8 - 1)).toBeLessThanOrEqual(0.2);
    // B7: 7.6 kg from its first element set to the day it came down (GCAT: noon, half a day either way)
    const el = elementsFromRecord(NAPA2.elements);
    const p = predictReentry(el, lifetimeSpacecraft(design('rtaf-napa2')), measuredActivity(HISTORY as SolarDaily, null).series, 3000);
    const actual = Date.parse(`${NAPA2.decay}T12:00:00Z`) / 86400000 + 2440587.5 - (el.jdEpoch + el.jdEpochFrac);
    expect(Math.abs((p.jd! - p.from) / actual - 1)).toBeLessThanOrEqual(0.25);
  }, 120_000);

  it('burn the fuel GOES-16 is published to have burned, and not the one figure that no engine could (B8)', () => {
    const goes = design('goes16').propulsion!;
    // its data book's masses before and after the climb, p. 19-2, and the climb between the two published orbits, 1005 m/s
    expect(Math.abs(propellantFor(5191.53, 1004.7, goes.isp) / (5191.53 - 3765.94) - 1)).toBeLessThanOrEqual(0.05);
    // GSAT-10's first burn is printed as 362 kg in 1 h 55 min at 440 N. That is an engine of some 855 s, where the best
    // chemical ones give under 470 s, so the figure is a misprint and holds nothing; the template's engine burns 983 kg
    const gsat = design('gsat10').propulsion!, impulse = gsat.thrust * (3600 + 55 * 60);
    expect(impulse / (362 * 9.80665)).toBeGreaterThan(800);
    expect(Math.round(impulse / (gsat.isp * 9.80665))).toBe(983);
  });

  it('have a name, a description and a heading in all three languages', () => {
    for (const t of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) {
      const text = TEMPLATE_TEXT[t.id];
      for (const dict of [en, ru, th] as Record<string, string>[]) for (const key of [text.name, text.about, TEMPLATE_GROUP[t.group]]) expect(dict[key], `${t.id} ${key}`).toBeTruthy();
    }
  });
});
