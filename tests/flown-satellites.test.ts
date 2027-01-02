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
 *   is the published one within 0.06°. Of Thaicom 8 the lift-off mass, the
 *   orbit and the life are published; its fuel is that mass less the brief's
 *   estimate of the dry one, its array and its battery are the brief's
 *   estimates, and THAICOM 8 below works all of them out again;
 * - WORKED-OUT FIGURES come back to the published ones they stand for: a dish
 *   has the published gain to 0.05 dB and, with its power and line loss, the
 *   published EIRP to 0.1 dB (Thaicom 8's gain and EIRP are the brief's
 *   estimates, held as closely); a station has the published G/T to
 *   0.05 dB/K; a camera's picture is the published one within 1 % (NAPA-2's
 *   from 500 km, THEOS-2's from its orbit, Sentinel-2's from its orbit within
 *   2 %, its 290 km across too);
 *   NAPA-2's node is 02:06 to 0.05 h;
 * - every number of every design is sourced or a labelled estimate; a source
 *   carries an address, or is the ring's definition, and every source and
 *   estimate names a field the design has, or one of the three it leaves empty
 *   on purpose: the node, the burn into place, the payload in the shadow;
 * - WHY (added on 2026-12-31, before the run): every estimate of the seven has a
 *   kind, one of the nine, and a text, so none is bare; nothing that is not an
 *   estimate has a kind; and no text of any template names a file of this code,
 *   the earlier seven's too, since students read them;
 * - THE GEOSTATIONARY RING is a definition and nobody's estimate: Thaicom 8's
 *   and GOES-16's perigee, apogee and inclination are 'sourced', and the text
 *   says so. The height is 35,786 km, exactly, which is within 0.5 km (the last
 *   digit) of a circle turned once in 86 164.0905 s, and the inclination is 0;
 * - HOW MANY figures are published or worked out ('sourced') and how many are
 *   estimates, which the owner is told: counted with `fieldOrigin` over the
 *   number fields the design has, those of SATELLITE_FIELDS whose value is a
 *   number. An engine, a camera or a node the design has not got counts for
 *   nothing, nor does a menu (the mount, the regulator, the station). Exactly:
 *   Thaicom 8 has 10 and 30 of 40, GOES-16 27 and 13 of 40, THEOS-2 13 and 33
 *   of 46. Counted by hand from the templates' lists before the run. They are a
 *   record of what the owner was told, so a figure that moves them is told too;
 * - I_d and the yearly loss are the array rule's own for the orbit and life;
 * - D-47 (docs/DECISIONS.md), which wants one feasible template for every kind
 *   and a label where one is short: whatever month it starts in, NAPA-2,
 *   Sentinel-2, GOES-16, Galileo and Thaicom 8 have array, battery and Δv
 *   enough (the brief's B9), and THEOS-2 and SMAP are short of exactly what
 *   their texts say: both of Δv, by under 60 m/s, and SMAP's array by 0 to
 *   5 %. Every one is tried on twelve dates a month apart;
 * - the brief's B6, B7 and B8 (its §4.5): NAPA-2's mean power at its node of
 *   July 2021 within 20 % of its builder's 8.0 W, its re-entry within 25 % of
 *   its life, and the fuel of a published burn within 5 %: GOES-16's. Of
 *   Thaicom 8 no burn and no total Δv is published, so B8 asks nothing of it.
 *
 * THAICOM 8 (the brief's §5.1), added on 2026-12-31 before the first run with
 * it. Its numbers are typed from the brief's table and from the quotes behind
 * it (phase5-satellite in the project's folder), not from the template:
 * - every figure of the brief's table, exactly; the body's three edges each on
 *   its own axis, as the maker's sheet for the bus names them: 1.75 m high,
 *   1.7 m wide and 1.8 m long. (Until the review they were held in any order.)
 *   The inertia is that body's, uniform, at 3025 kg: within 5 kg·m², half of
 *   the last of the three digits it is kept to;
 * - DRY MASS: the mean share of three sisters that lifted off at 3000 kg, of
 *   3025 kg, rounded to 10 kg: exactly, and the fuel is the rest, exactly;
 * - PANELS: eight of 2.17 × 1.68 m. The area lies between what eight come to
 *   with both edges half a centimetre shorter and half a centimetre longer,
 *   which is all that the printed size says;
 * - BATTERY: two of 4840 Wh, the least that the sheets print ("more than"), and
 *   the BUS LOAD: 6.0 kW less 5.0 kW, exactly;
 * - CARRIER: 30 million symbols a second at 1.980636 bits each is the data rate
 *   to 0.05 Mbit/s, and an E_s/N₀ of 6.62 dB less those bits in dB is the
 *   E_b/N₀ to 0.005 dB: half of the last digit the brief prints;
 * - Δv: the least that two impulsive burns take from 347 × 90 190 km at 21.2°
 *   to the ring, searched for here with constants typed here and nothing from
 *   src/: the turn shared in steps of 0.01°, from the apogee and from the
 *   perigee. The template's is within 1 m/s of it, the last digit it prints;
 * - LOADS: on the published 5 kW the array or the battery is short on one of
 *   the twelve dates, and going down from there by whole hundreds of watts the
 *   first load with neither short on any of them is 4100 W, exactly, and
 *   4200 W is short. It was 3200 W until the packing of its cells took the
 *   place of the rule's default (the brief's fifth issue);
 * - PACKING: 0.89, counted on the maker's drawing, is this satellite's own: 24
 *   rows of 52 cells less 25, of 26.62 cm² each, on 3.64 m² is that to 0.005,
 *   and with it the array rule leaves 0.762 of the cells' power, to the third
 *   digit. The other satellites keep theirs. The brief's row says what the
 *   count rests on and what was not allowed: each point of that list is looked
 *   for in it;
 * - THE PAGE'S TEXT, in three languages: the powers it gives are, in this order,
 *   the 5 kW its maker prints, the 5.55 kW that the maker offers the bus for,
 *   the 4.1 kW the array has for the payload, the 1 kW for the bus and the
 *   4.1 kW set here, and no others; the last three are the
 *   design's own loads; the 3025 kg are with the fuel; and the gap is called
 *   this page's estimate and not a want of power on the real satellite;
 * - LABELS: which figures are estimates and which are published or worked out,
 *   each list whole and exact, with the two menus the brief's tables name, the
 *   mount and the regulator. The wheels, the dipole and the centre of pressure,
 *   which the brief leaves as they stood for the satellite before (its rule 3),
 *   say that they were chosen, and so does the loss before the antenna, an
 *   assumption that cancels in the EIRP:
 *   the antenna's text must say its 1.5 dB and call them that. Every text
 *   names what the brief says the figure is taken from; and
 *   where the sources disagree it says so: the two lift-off masses printed for
 *   SKY Mexico-1, the larger battery of Amazonas 4A, Star One C3's lower EIRP,
 *   the lower efficiency of the cell maker's larger cells, and the four bus
 *   loads of which the least is taken.
 */
import { describe, expect, it } from 'vitest';
import type { EstimateKind } from '../src/design/satellite-spec';
import BRIEF from '../docs/development/plan/S20-P5-satellite.md?raw';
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
/** A year from the design date, a month apart: whatever month a design starts in. */
const TWELVE_DATES = Array.from({ length: 12 }, (_, k) => 2461314.5 + (365 / 12) * k);

describe('the satellites the designer starts from', () => {
  it('are seven that flew, Thailand\'s first, and the invented seven are kept beside them for what names them', () => {
    expect(SATELLITE_TEMPLATES).toBe(FLOWN_SATELLITES);
    expect(SATELLITE_TEMPLATES.map((t) => [t.id, t.group, t.kind])).toEqual([
      ['rtaf-napa2', 'thai', 'science'], ['gistda-theos2', 'thai', 'earthObs'], ['thaicom8', 'thai', 'comsat'], ['sentinel2', 'world', 'earthObs'],
      ['goes16', 'world', 'weather'], ['galileo', 'world', 'navigation'], ['smap', 'world', 'science'],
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
      // the dry 1270 kg, the 29.1 m² and the 4840 Wh are the brief's estimates
      thaicom8: [3025, 3025 - 1270, null, null, null, 15, 29.1, 2 * 4840],
      sentinel2: [1144, 133, 786, 786, 98.62, 7.25, 7.2, 87 * 28],
      goes16: [5191.64, 1627.7 + 699.7, null, null, null, 15, 26.62, 2 * 6120],
      galileo: [730, 63, 23_222, 23_222, 56, 12, 2 * 5.41, 3800],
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
    for (const [id, gain] of [['rtaf-napa2', 6], ['sentinel2', 4], ['goes16', 33.65], ['galileo', 14.3], ['thaicom8', 35.7], ['smap', 3.5]] as const) expect(Math.abs(gainOf(id) - gain), id).toBeLessThanOrEqual(0.05);
    for (const [id, dbw] of [['goes16', 70.3 - 30], ['galileo', 35.06], ['thaicom8', 55]] as const) {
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
        // the ring over the equator is a definition; every other published figure says where to read it
        if (o.kind === 'sourced' && !/geostationary ring/.test(o.source)) expect(o.source, `${t.id} ${path}`).toMatch(/https?:\/\//);
      }
      const empty = ['orbit.raan', 'propulsion.insertionDv', 'power.payloadInEclipse'];
      for (const path of Object.keys(t.sources)) if (!empty.includes(path)) expect(valueAt(d, path), `${t.id} ${path}`).not.toBeUndefined();
    }
  });

  it('say of every estimate what it rests on, in a kind and in a text that names no file of this code', () => {
    const kinds: readonly EstimateKind[] = ['sister', 'rule', 'closes', 'workedOut', 'part', 'receiver', 'typical', 'chosen', 'leftEmpty'];
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      // the numbers, and the five menus the bench marks
      for (const path of [...SATELLITE_FIELDS.map((f) => f.path), 'power.mount', 'power.regulation', 'power.payloadInEclipse', 'adcs.mode', 'comms.station']) {
        if (valueAt(d, path) === undefined && path !== 'power.payloadInEclipse') continue;
        const o = fieldOrigin(d, path);
        if (o.kind === 'estimate') expect(o.source, `${t.id} ${path} is bare`).toBeTruthy();
      }
      expect([...t.estimates!].sort(), t.id).toEqual(Object.keys(t.why!).sort());
      for (const path of t.estimates!) {
        expect(kinds, `${t.id} ${path}`).toContain(t.why![path]);
        expect(t.sources[path], `${t.id} ${path}`).toBeTruthy();
      }
    }
    for (const t of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) {
      // an address may have such a folder in it; the words beside it may not
      for (const [path, text] of Object.entries(t.sources)) expect(text.replace(/https:\/\/\S+/g, ''), `${t.id} ${path}`).not.toMatch(/\b(src|tests|docs)\/|\.ts\b/);
    }
  });

  it('take the geostationary ring as a definition, not as an estimate', () => {
    // the circle turned once in a sidereal day; constants typed here (km³/s², s, km)
    const height = Math.cbrt(398_600.4418 * (86_164.0905 / (2 * Math.PI)) ** 2) - 6378.137;
    expect(Math.abs(height - 35_786)).toBeLessThanOrEqual(0.5);
    for (const id of ['thaicom8', 'goes16']) {
      const d = design(id);
      expect([d.orbit.perigee, d.orbit.apogee, d.orbit.inclination], id).toEqual([35_786e3, 35_786e3, 0]);
      for (const path of ['orbit.perigee', 'orbit.apogee', 'orbit.inclination']) {
        const o = fieldOrigin(d, path);
        expect(o.kind, `${id} ${path}`).toBe('sourced');
        if (o.kind === 'sourced') for (const word of [/geostationary/, /sidereal day/, /35,786 km/, /equator/]) expect(o.source, `${id} ${path}`).toMatch(word);
      }
    }
  });

  it('have as many published and estimated figures as the owner is told', () => {
    const count = (id: string): { numbers: number; sourced: number; estimate: number } => {
      const d = design(id);
      const kinds = SATELLITE_FIELDS.filter(({ path }) => typeof valueAt(d, path) === 'number').map(({ path }) => fieldOrigin(d, path).kind);
      return { numbers: kinds.length, sourced: kinds.filter((k) => k === 'sourced').length, estimate: kinds.filter((k) => k === 'estimate').length };
    };
    expect(count('thaicom8')).toEqual({ numbers: 40, sourced: 10, estimate: 30 });
    expect(count('goes16')).toEqual({ numbers: 40, sourced: 27, estimate: 13 });
    expect(count('gistda-theos2')).toEqual({ numbers: 46, sourced: 13, estimate: 33 });
  });

  it('use the array rule\'s own I_d and yearly loss for their orbit and life', () => {
    const packing: Record<string, number | undefined> = { sentinel2: 0.9, galileo: 0.717, smap: 0.8, thaicom8: 0.89 };
    // Galileo's panels are published at 60 to 63 °C in the sunlight; the others take their orbit's
    const temperature: Record<string, number | undefined> = { galileo: 61.5 };
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      expect(d.power.Id, t.id).toBe(inherentDegradation({ orbit: arrayOrbitOf(d.orbit), packing: packing[t.id], temperature: temperature[t.id] }));
      expect(lossIsRules(d), t.id).toBe(true);
    }
    // the brief prints Thaicom 8's to three digits
    expect(design('thaicom8').power.Id).toBeCloseTo(0.762, 3);
  });

  it('close, one of every kind, and are short of only what their texts say (D-47)', () => {
    const short: Record<string, string[]> = { 'gistda-theos2': ['dv'], smap: ['array', 'dv'] };
    const closing = new Set<string>();
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      for (const jd of TWELVE_DATES) {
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

  it('burn the fuel GOES-16 is published to have burned (B8)', () => {
    const goes = design('goes16').propulsion!;
    // its data book's masses before and after the climb, p. 19-2, and the climb between the two published orbits, 1005 m/s
    expect(Math.abs(propellantFor(5191.53, 1004.7, goes.isp) / (5191.53 - 3765.94) - 1)).toBeLessThanOrEqual(0.05);
  });

  it('say how far an array\'s agreement with its published power goes', () => {
    const said = (id: string): string => Object.values(satelliteTemplateById(id)!.sources).join('\n');
    // 1904 W is the least, with one section of the array failed; the page has a whole one
    expect(said('galileo')).toMatch(/section[^.;]*fail|fail[^.;]*section/i);
    // the same book has 4830 W and, in another table, 4960 W for June
    for (const words of [/4[ ,]?830 W/, /4[ ,]?960 W/]) expect(said('goes16')).toMatch(words);
    // the 2302 W of its slides are of bare cells at 28 °C, not of the array in orbit
    for (const words of [/2[ ,]?302 W/, /28 °C/]) expect(said('sentinel2')).toMatch(words);
    // the area was worked back from the 25 W, so that they agree proves nothing
    expect(satelliteTemplateById('rtaf-napa2')!.sources['power.arrayArea']).toMatch(/25 W/);
    expect(satelliteTemplateById('rtaf-napa2')!.sources['power.arrayArea']).toMatch(/worked (back|out)/i);
    // nobody publishes it, and nobody publishes a power to hold it to
    const theos = fieldOrigin(design('gistda-theos2'), 'power.arrayArea');
    expect(theos.kind).toBe('estimate');
    expect(satelliteTemplateById('gistda-theos2')!.sources['power.arrayArea']).toMatch(/no source|not published|nobody publishes/i);
  });

  it('have a name, a description and a heading in all three languages', () => {
    for (const t of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) {
      const text = TEMPLATE_TEXT[t.id];
      for (const dict of [en, ru, th] as Record<string, string>[]) for (const key of [text.name, text.about, TEMPLATE_GROUP[t.group]]) expect(dict[key], `${t.id} ${key}`).toBeTruthy();
    }
  });
});

/**
 * The least sum of two impulsive burns, m/s, from `perigee` × `apogee` km at
 * `tilt` degrees to the geostationary ring, over how the turn of the plane is
 * shared (steps of 0.01°) and where the first burn is made: at the apogee, to
 * raise the perigee to the ring, or at the perigee, to bring the apogee there.
 * Both points lie over the equator. Written for this test, with its own
 * constants; nothing here comes from src/.
 */
function leastToRing(perigee: number, apogee: number, tilt: number): { dv: number; first: number } {
  const mu = 398_600.4418, earth = 6378.137, ring = 42_164.17; // km³/s², km, km
  const speed = (at: number, other: number): number => Math.sqrt(mu * (2 / at - 2 / (at + other)));
  const burn = (from: number, to: number, turn: number): number => Math.sqrt(from ** 2 + to ** 2 - 2 * from * to * Math.cos((turn * Math.PI) / 180));
  let best = { dv: Infinity, first: Number.NaN };
  const low = earth + perigee, high = earth + apogee, steps = Math.round(tilt / 0.01);
  for (const [at, other] of [[high, low], [low, high]]) {
    for (let k = 0; k <= steps; k++) {
      const first = (tilt * k) / steps;
      const dv = 1000 * (burn(speed(at, other), speed(at, ring), first) + burn(speed(ring, at), speed(ring, ring), tilt - first));
      if (dv < best.dv) best = { dv, first };
    }
  }
  return best;
}

describe('Thaicom 8, estimated as the brief\'s §5.1 rules', () => {
  const d = design('thaicom8');

  it('has every figure of the brief\'s table', () => {
    expect(d.lifeYears).toBe(15);
    expect(d.bus.dryMass).toBe(1270);
    expect(d.bus.size).toEqual({ width: 1.7, height: 1.75, depth: 1.8 });
    expect(d.power).toMatchObject({ payloadW: 4100, busW: 1000, arrayArea: 29.1, cellEff: 0.283, mount: 'oneAxis', regulation: 'DET', batteryWh: 9680, dod: 0.8 });
    expect(d.propulsion).toEqual({ thrust: 450, isp: 326, propellant: 1755, insertionDv: 1487 });
    expect(d.adcs).toMatchObject({ pointingDeg: 0.1, wheelH: 50, residualDipole: 10, cpOffset: 0.3 });
    // a uniform box of 3025 kg, about its width, its height and its length: the two other edges squared
    const box = [1.75 ** 2 + 1.8 ** 2, 1.7 ** 2 + 1.8 ** 2, 1.7 ** 2 + 1.75 ** 2].map((x) => (3025 / 12) * x);
    box.forEach((about, axis) => expect(Math.abs(d.adcs.inertia[axis] - about), `inertia ${axis}`).toBeLessThanOrEqual(5));
    expect(d.comms).toMatchObject({ txPowerW: 120, lineLoss: 1.5, frequency: 11.52e9, dataRate: 59.4e6, requiredEbN0: 3.65, rxAntennaD: 0.6, rxNoiseK: 250, losses: 4 });
    // a communications satellite has no camera, and its payload works through the shadow
    expect(d.payload).toBeNull();
    expect(d.power.payloadInEclipse).not.toBe(false);
  });

  it('is as dry as three sisters are on average, and carries the rest as fuel', () => {
    // dry over lift-off mass, kg: Amazonas 4A (its operator), SKY Mexico-1 (SatBeams; the lift-off mass its launch kit's), Intelsat New Dawn (its launch kit)
    const shares = [1241 / 3000, 1250 / 3000, 1283 / 3000], share = shares.reduce((sum, x) => sum + x, 0) / shares.length;
    expect(share).toBeCloseTo(0.419, 3);
    expect(d.bus.dryMass).toBe(Math.round((share * 3025) / 10) * 10);
    expect(d.propulsion!.propellant).toBe(3025 - d.bus.dryMass);
    expect(wetMass(d)).toBe(3025);
  });

  it('has eight panels of the size measured on its sister\'s drawing, two batteries and the bus load a sister leaves', () => {
    const eight = (half: number): number => 2 * 4 * (2.17 + half) * (1.68 + half);
    expect(d.power.arrayArea).toBeGreaterThanOrEqual(eight(-0.005));
    expect(d.power.arrayArea).toBeLessThanOrEqual(eight(0.005));
    // two of 4840 Wh (SES-8's sheet and eleven more); SKY Mexico-1's 6.0 kW at the end of its life less about 5.0 kW for its payload
    expect(d.power.batteryWh).toBe(2 * 4840);
    expect(d.power.busW).toBe(6000 - 5000);
    // the cells of one panel, counted on the maker's drawing of this satellite, over the panel: m² over m²
    expect(Math.abs(((24 * 52 - 25) * 26.62e-4) / 3.64 - 0.89)).toBeLessThanOrEqual(0.005);
  });

  it('sends the carrier that is listed for it: 30 Msymbol/s of 8PSK 2/3', () => {
    const symbols = 30e6, bits = 1.980636, esN0 = 6.62; // LyngSat, 11 520 MHz; ETSI EN 302 307-1, Table 13
    expect(Math.abs(d.comms.dataRate - symbols * bits)).toBeLessThanOrEqual(0.05e6);
    expect(Math.abs(d.comms.requiredEbN0 - (esN0 - 10 * Math.log10(bits)))).toBeLessThanOrEqual(0.005);
  });

  it('needs the Δv to the ring that a search of its own finds from the orbit it was tracked in', () => {
    const least = leastToRing(347, 90_190, 21.2);
    // the turn is shared: some of it is left for the second burn
    expect(least.first).toBeGreaterThan(0);
    expect(least.first).toBeLessThan(21.2);
    expect(Math.abs(d.propulsion!.insertionDv! - least.dv)).toBeLessThanOrEqual(1);
  });

  it('has the largest payload load in whole hundreds of watts that its array and its battery carry in every month', () => {
    const short = (payloadW: number): boolean => TWELVE_DATES.some((jd) => {
      const { power } = designFigures({ ...d, power: { ...d.power, payloadW } }, jd);
      return power.margin!.value < 0 || power.depth.value > d.power.dod;
    });
    // the published 5 kW goes on the bench first, and the rule is for when it does not close
    let load = 5000;
    expect(short(load), 'the published 5 kW').toBe(true);
    while (load > 0 && short(load)) load -= 100;
    expect(load).toBe(4100);
    expect(short(4200), '4200 W').toBe(true);
    expect(d.power.payloadW).toBe(load);
  }, 120_000);

  it('has a packing of its own, and the brief says what the count rests on and what was not allowed', () => {
    const section = BRIEF.slice(BRIEF.indexOf('### 5.1 '), BRIEF.indexOf('\n## 6.'));
    const row = section.split('\n').filter((line) => line.startsWith('|') && /packing/i.test(line.split('|')[1]));
    expect(row, 'one row of the brief\'s table').toHaveLength(1);
    for (const words of [/0\.89/, /estimate/i, /drawing/i]) expect(row[0]).toMatch(words);
    // what is said of it: the row, and the paragraph under the tables with its points
    const from = section.indexOf('**The packing\'s row'), said = `${row[0]}\n${section.slice(from, section.indexOf('\n**', from))}`;
    expect(from).toBeGreaterThan(0);
    const says: Record<string, RegExp> = {
      'its range': /0\.87 to 0\.92/, 'the field was left at the default': /default/i, 'it had no row': /\brow\b/i,
      'it was added after the shortfall was seen': /short/i, 'the count uses no figure of power': /no (figure of )?power|power figure/i,
      'the cell\'s size and maker are assumed': /assum/i,
      'why not the bus\'s: Galaxy XII': /Galaxy XII/, 'Galaxy 14': /Galaxy 14/, 'Horizons-2': /Horizons-2/, 'Telkom 2': /Telkom 2/,
      'not allowed: a larger area': /33 m²/, 'a better day path': /0\.91 to 0\.95/, 'a smaller bus load': /(under|below|less than) 1,?000 W/, 'the next hundred watts': /29\.4 m²/,
    };
    for (const [what, words] of Object.entries(says)) expect(said, what).toMatch(words);
    // and its text on the page
    const { sources, estimates } = satelliteTemplateById('thaicom8')!;
    expect(estimates).toContain('power.Id');
    for (const words of [/0\.89/, /drawing/i, /assum/i]) expect(sources['power.Id']).toMatch(words);
  });

  it('prints the maker\'s 5 kW and its 5,550 W for the bus beside what this array gives', () => {
    const { sources } = satelliteTemplateById('thaicom8')!;
    expect(sources['power.payloadW']).toMatch(/about 5 kW/);
    // in a source's text, or in the satellite's own in all three languages
    const about = ([en, ru, th] as Record<string, string>[]).every((dict) => /5[ ,\u00a0]?550[ \u00a0](W|Вт|วัตต์)/.test(dict[TEMPLATE_TEXT.thaicom8.about]));
    expect(about || Object.values(sources).some((text) => /5[ ,]?550 W/.test(text)), '5,550 W').toBe(true);
  });

  it('tells the reader, in three languages, both loads and whose estimate the gap is', () => {
    const { payloadW, busW } = d.power;
    const texts = [
      [en, /([\d.,]+) kW/g, [/3,025 kg with its fuel/, /payload uses about 5 kW/, /this bus for payloads of up to 5\.55 kW after 15 years/, /1 kW for the bus/, /this page's estimate/, /does not mean that the real satellite is short of power/]],
      [ru, /([\d.,]+) кВт/g, [/3 ?025 кг с топливом/, /полезная нагрузка потребляет около 5 кВт/, /платформа предлагается для нагрузок до 5,55 кВт после 15 лет/, /1 кВт служебным системам/, /расчёта на этой странице/, /не значит, что самому спутнику не хватает энергии/]],
      [th, /([\d.,]+) กิโลวัตต์/g, [/3,025 กก\. รวมเชื้อเพลิง/, /อุปกรณ์ภารกิจใช้ไฟราว 5 กิโลวัตต์/, /โครงแบบนี้จ่ายไฟให้อุปกรณ์ภารกิจได้ถึง 5\.55 กิโลวัตต์หลังใช้งาน 15 ปี/, /1 กิโลวัตต์ของระบบดาวเทียม/, /การประมาณของหน้านี้/, /ไม่ได้แปลว่าดาวเทียมจริงไฟไม่พอ/]],
    ] as const;
    for (const [dict, power, says] of texts) {
      const about = (dict as Record<string, string>)[TEMPLATE_TEXT.thaicom8.about];
      const kW = [...about.matchAll(power)].map((m) => Number(m[1].replace(',', '.')));
      expect(kW, about).toEqual([5, 5.55, 4.1, 1, 4.1]);
      expect(kW.slice(2), about).toEqual([payloadW / 1000, busW / 1000, payloadW / 1000]);
      for (const words of says) expect(about).toMatch(words);
    }
  });

  it('labels what is estimated and sources what is published', () => {
    const found: Record<'estimate' | 'sourced', string[]> = { estimate: [], sourced: [] };
    for (const path of [...SATELLITE_FIELDS.map((f) => f.path), 'power.mount', 'power.regulation']) {
      if (valueAt(d, path) === undefined) continue; // no camera, no node
      const o = fieldOrigin(d, path);
      expect(o.kind, path).not.toBe('yours');
      found[o.kind === 'sourced' ? 'sourced' : 'estimate'].push(path);
    }
    expect(found.estimate.sort()).toEqual([
      'bus.dryMass', 'propulsion.propellant', 'bus.size.width', 'bus.size.height', 'bus.size.depth',
      'power.arrayArea', 'power.cellEff', 'power.mount', 'power.regulation', 'power.batteryWh', 'power.dod', 'power.busW', 'power.payloadW',
      'propulsion.thrust', 'propulsion.isp', 'comms.txPowerW', 'comms.txAntennaD', 'comms.rxAntennaD', 'comms.rxNoiseK', 'comms.losses', 'adcs.pointingDeg',
      // the array rule's own, in every template
      'power.Id', 'power.degPerYear',
      // chosen, or the same for every satellite here
      'adcs.wheelH', 'adcs.residualDipole', 'adcs.cpOffset', 'bus.cd', 'adcs.inertia.0', 'adcs.inertia.1', 'adcs.inertia.2', 'comms.minElDeg', 'comms.lineLoss',
    ].sort());
    expect(found.sourced.sort()).toEqual([
      'lifeYears', 'propulsion.insertionDv', 'comms.frequency', 'comms.dataRate', 'comms.requiredEbN0',
      // the geostationary ring's definition
      'orbit.perigee', 'orbit.apogee', 'orbit.inclination',
      // the designer's shared figures, with their books
      'bus.cr', 'power.batteryEff',
    ].sort());
  });

  it('says in each text what the figure is taken from', () => {
    const { sources } = satelliteTemplateById('thaicom8')!;
    // the maker's sheet, which names the axes, and Hall's paper, which has the same three
    const body = [/geostar-2-bus/, /1\.75 m high, 1\.7 m wide and 1\.8 m long/, /HALL\.pdf/, /1\.75 × 1\.7 × 1\.8 m/];
    const named: Record<string, RegExp[]> = {
      lifeYears: [/15 years/, /at least 15/],
      // the page that gives SKY Mexico-1's dry mass has another lift-off mass than its launch kit
      'bus.dryMass': [/Amazonas 4A, 1,241 kg/, /New Dawn, 1,283 kg/, /SKY Mexico-1, 1,250 kg \([^)]*satbeams[^)]*2,475 kg at lift-off[^)]*3,000 kg\)/, /0\.419/, /3,025 kg/],
      'propulsion.propellant': [/3,025 kg/, /3,000 kg/, /3,200 kg/, /both its propulsion systems/, /gas that pushes it/],
      'bus.size.width': body, 'bus.size.height': body, 'bus.size.depth': body,
      'power.arrayArea': [/four panels/, /2\.17 × 1\.68 m/, /Galaxy XII/],
      // 28.3 % is the maker's figure for its small cells only
      'power.cellEff': [/UTJ/, /28\.3 % is [^.]*under 32 cm²/, /27\.6 to 27\.7 %/, /spectrolab/],
      'power.mount': [/Galaxy 15/, /HALL\.pdf/],
      'power.regulation': [/Not published/, /geostar-2-bus/, /36 V/, /Direct energy transfer is kept from the design of another communications satellite/],
      'power.batteryWh': [/more than 4,840 Wh/, /SES-8/, /eleven more/, /Amazonas 4A has two of more than 5,053 Wh/],
      'power.dod': [/80%/],
      'power.busW': [/SKY Mexico-1/, /6\.0 kW/, /5\.0 kW/, /least of four/, /1\.0 to 2\.2 kW/],
      'power.payloadW': [/about 5 kW/, /whole hundreds of watts/, /SES-8's 5 kW for 24 channels/, /about 19 of them/, /up to 5,550 W after 15 years/],
      // counted, with the cell's size assumed
      'power.Id': [/Packing 0\.89/, /counted on the maker's drawing/, /0\.87 to 0\.92/, /24 rows of about 52 cells/, /26\.62 cm²/, /is an assumption/, /3\.25 of the panel's 3\.64 m²/],
      // how these three came to be, and what stands beside them only for comparison
      'adcs.wheelH': [/^Not published\. 50 N·m·s is kept from this site's earlier teaching design/, /For comparison, GOES-16/],
      'adcs.residualDipole': [/^Not published\. 10 A·m² is kept from this site's earlier teaching design/, /For comparison, FireSat/],
      'adcs.cpOffset': [/^Not published\. 0\.3 m is kept from the design of another communications satellite/, /For comparison, FireSat/],
      'comms.lineLoss': [/Not published: an assumption/],
      'propulsion.thrust': [/BT-4/, /450 N/, /500 N/], 'propulsion.isp': [/BT-4/, /326 s/, /329 s/],
      'propulsion.insertionDv': [/347 × 90,190 km at 21\.2°/, /Report 726/],
      'comms.txPowerW': [/SES-8/, /120 W/],
      'comms.txAntennaD': [/35\.7 dBi/, /55 dBW/, /1\.5 dB lost before it/, /good to about 3 dB/, /47 dBW/, /Amazonas 4A/, /Star One C3/, /52\.5 dBW/],
      'comms.frequency': [/lyngsat/, /11,520 MHz/], 'comms.dataRate': [/lyngsat/, /30 million symbols/, /8PSK 2\/3/, /1\.980636/, /etsi/],
      'comms.requiredEbN0': [/6\.62 dB/, /etsi/, /real receiver needs a little more/],
      'comms.rxAntennaD': [/60 cm/], 'comms.rxNoiseK': [/250 K/, /4 dB/, /0\.7 dB/, /0\.3 dB/], 'comms.losses': [/4 dB/, /0\.2 %/, /12\.2 GHz/, /Bangkok/],
      'adcs.pointingDeg': [/0\.1°/, /hosted/],
    };
    for (const [path, words] of Object.entries(named)) for (const word of words) expect(sources[path], path).toMatch(word);
  });

  it('says that 1.5 dB are lost before the antenna, without which 120 W and 35.7 dBi are not 55 dBW', () => {
    expect(fieldOrigin(d, 'comms.lineLoss').kind).toBe('estimate');
    const { sources } = satelliteTemplateById('thaicom8')!;
    expect(sources['comms.txAntennaD']).toMatch(/1\.5 dB/);
    // and that nobody publishes them
    expect(sources['comms.txAntennaD']).toMatch(/1\.5 dB are an assumption/);
  });
});
