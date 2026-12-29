/**
 * The seven satellites that flew, which the designer starts from (S20 Phase
 * 5, topic 5; docs/development/plan/S20-P5-satellite.md §5):
 * src/data/flown-satellites.ts.
 *
 * Bounds, written here before this file's first run:
 * - PUBLISHED FIGURES, typed here again from the sources and not read from the
 *   file: lift-off mass, fuel, orbit, life, array area and battery, exactly
 *   (GOES-16 to 0.01 kg, as its data book prints the parts of its mass);
 * - WORKED-OUT FIGURES come back to the published ones they stand for: a dish
 *   has the published gain to 0.05 dB and, with its power and line loss, the
 *   published EIRP to 0.1 dB; a station has the published G/T to 0.05 dB/K; a
 *   camera's picture is the published one within 1 % (NAPA-2's from 500 km,
 *   THEOS-2's from its orbit, Sentinel-2's from its orbit within 2 %);
 *   NAPA-2's node is 02:06 to 0.05 h;
 * - every number of every design is sourced or a labelled estimate, a source
 *   carries an address or a path in this repository, and every source and
 *   estimate names a field the design has;
 * - I_d and the yearly loss are the array rule's own for the orbit and life;
 * - D-47 (docs/DECISIONS.md), which wants one feasible template for every kind
 *   and a label where one is short: whatever month it starts in, NAPA-2,
 *   Sentinel-2, GOES-16, Galileo and GSAT-10 have array, battery and Δv
 *   enough, and THEOS-2 and SMAP are short of exactly what their texts say:
 *   both of Δv, by under 60 m/s, and SMAP's array by 0 to 5 %.
 */
import { describe, expect, it } from 'vitest';
import { FLOWN_SATELLITES } from '../src/data/flown-satellites';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES, satelliteTemplateById } from '../src/data/satellite-templates';
import { SATELLITE_FIELDS, TEMPLATE_GROUP, TEMPLATE_TEXT, designFigures, designFromTemplate, fieldOrigin, valueAt } from '../src/design/satellite-model';
import { wetMass } from '../src/design/satellite-area';
import { arrayOrbitOf, lossIsRules } from '../src/design/satellite-array';
import { RX_DISH_EFFICIENCY, TX_DISH_EFFICIENCY } from '../src/design/satellite-link';
import { inherentDegradation } from '../src/orbit/power';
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
      'gistda-theos2': [455, 30, 621, 621, 97.91, 10, 3.5, null],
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
    const cam = design('gistda-theos2').payload!;
    expect(Math.abs(swathWidth(621e3, 2 * Math.atan((cam.pixels * cam.pixelPitch) / (2 * cam.focalLength)))! / 10.3e3 - 1)).toBeLessThanOrEqual(0.01);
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
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      expect(d.power.Id, t.id).toBe(inherentDegradation({ orbit: arrayOrbitOf(d.orbit), packing: packing[t.id] }));
      expect(lossIsRules(d), t.id).toBe(true);
    }
  });

  it('close, one of every kind, and are short of only what their texts say (D-47)', () => {
    const short: Record<string, string[]> = { 'gistda-theos2': ['dv'], smap: ['array', 'dv'] };
    const closing = new Set<string>();
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      // the arrays of NAPA-2 and Sentinel-2 are nearly all used, so every month is tried; the others have room, or are held to a range
      const starts = ['rtaf-napa2', 'sentinel2'].includes(t.id) ? 12 : 2;
      for (const jd of Array.from({ length: starts }, (_, k) => 2461314.5 + (365 / starts) * k)) {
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
  }, 120_000); // 34 years of eclipses: 8 s alone

  it('have a name, a description and a heading in all three languages', () => {
    for (const t of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) {
      const text = TEMPLATE_TEXT[t.id];
      for (const dict of [en, ru, th] as Record<string, string>[]) for (const key of [text.name, text.about, TEMPLATE_GROUP[t.group]]) expect(dict[key], `${t.id} ${key}`).toBeTruthy();
    }
  });
});
