/**
 * A design opened from the requirements page: its numbers are neither the
 * satellite's nor the student's, and its marks say so (S20 Phase 5, the
 * owner's "go on mending" of 31 December 2026, ruling U4). Until then a panel
 * area of 6.008917 m² that the page had worked out was marked "yours", though
 * nobody had typed it. Written from the ruling, before the code.
 *
 * - `fieldOrigin` gives `{ kind: 'required' }` for what the page worked out:
 *   the orbit, the camera, the array, the battery and, where data is asked,
 *   the transmitter and its rate. No number of a design just opened is
 *   "yours".
 * - A number the student then changes is "yours"; the others stay as they were.
 * - What the template gave and the page left keeps the template's origin.
 * - The mark lasts as long as the design: in the draft this browser keeps, in
 *   a saved record and in a file.
 *
 * AN INCLINATION THAT FOLLOWS THE HEIGHT is not the student's (second round of
 * mends, 31 December 2026, ruling R6): a sun-synchronous orbit's box is greyed
 * out and the page writes it, so a new height left "yours" on a number that
 * nobody typed. What the mark says is in tests/satellite-reason-on-screen.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { julianDate } from '../src/physics/orbital';
import { satelliteDesignProblems } from '../src/config/satellite-design';
import { DEFAULT_FORM, benchDesign, missionRequirements, templateDesign, tradeOptionsFor } from '../src/design/requirements-page';
import { tradeRow } from '../src/design/requirement-trades';
import { SATELLITE_FIELDS, designFromTemplate, fieldOrigin, keptSatelliteText, restoreKeptSatellite, valueAt, withSso, withValue } from '../src/design/satellite-model';
import { designDocument, designFileText, parseDesignDocument, readDesignFileText, type DesignRecord } from '../src/design/design-store';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';

const JD0 = julianDate(new Date(Date.UTC(2026, 11, 31)));
const kindOf = (d: SatelliteDesign, path: string): string => (fieldOrigin(d, path) as { kind: string }).kind;
const paths = (d: SatelliteDesign): string[] => SATELLITE_FIELDS.map((f) => f.path).filter((p) => valueAt(d, p) !== undefined);

/** The row of fifteen turns a day that the page's own form gives, opened as the page opens it. */
function opened(template: string, form: Partial<typeof DEFAULT_FORM> = {}): SatelliteDesign {
  const f = { ...DEFAULT_FORM, template, ...form };
  const tpl = templateDesign(template), req = missionRequirements(f);
  const row = tradeRow(req, tpl, { revs: 15, days: 1 }, tradeOptionsFor(f, JD0, null))!;
  const r = benchDesign(tpl, row, req, JD0, f.activity, 'opened', 'From requirements');
  if (!r.ok) throw new Error(r.key);
  return r.design;
}

/** What the page works out of a row, whatever the template. */
const WORKED = ['orbit.perigee', 'orbit.apogee', 'power.arrayArea', 'power.batteryWh', 'payload.focalLength', 'payload.aperture'];

describe('a design opened from the requirements page', () => {
  it('marks what the page worked out as the requirements\', and nothing as the student\'s', () => {
    for (const template of ['sentinel2', 'gistda-theos2', 'theos2']) {
      const d = opened(template), start = templateDesign(template);
      expect(paths(d).filter((p) => kindOf(d, p) === 'yours'), `${template}: marked "yours", typed by nobody`).toEqual([]);
      for (const p of WORKED) expect(kindOf(d, p), `${template} ${p}`).toBe('required');
      for (const p of ['comms.txPowerW', 'comms.dataRate']) if (valueAt(d, p) !== valueAt(start, p)) expect(kindOf(d, p), `${template} ${p}`).toBe('required');
    }
  });

  it('leaves what the template gave its own origin', () => {
    const d = opened('sentinel2'), start = templateDesign('sentinel2');
    for (const p of ['bus.dryMass', 'bus.cd', 'power.cellEff', 'adcs.pointingDeg', 'comms.frequency']) expect(fieldOrigin(d, p), p).toEqual(fieldOrigin(start, p));
    // and a design that did not come from that page has no such number
    for (const p of paths(start)) expect(kindOf(start, p), p).not.toBe('required');
  });

  it('gives a number to the student who changes it, and only that one', () => {
    const d = opened('sentinel2');
    const mine = withValue(d, 'power.arrayArea', 7.5);
    expect(kindOf(mine, 'power.arrayArea')).toBe('yours');
    for (const p of WORKED.filter((x) => x !== 'power.arrayArea')) expect(kindOf(mine, p), p).toBe('required');
    // changed twice, and an emptied box, are the student's too
    expect(kindOf(withValue(mine, 'power.arrayArea', 8), 'power.arrayArea')).toBe('yours');
    expect(kindOf(withValue(d, 'power.batteryWh', Number.NaN), 'power.batteryWh')).toBe('yours');
  });

  it('does not give the student an inclination that the page worked out again for another height', () => {
    const to = (d: SatelliteDesign, perigee: number, apogee: number): SatelliteDesign => withValue(withValue(d, 'orbit.apogee', apogee), 'orbit.perigee', perigee);
    // as opened from the requirements page, and as a satellite starts
    for (const d of [opened('sentinel2'), opened('gistda-theos2'), ...['rtaf-napa2', 'gistda-theos2', 'sentinel2', 'smap', 'theos2'].map((id) => designFromTemplate(id, 'x', 'x'))]) {
      const at = `${d.template}${d.required ? ', opened from the requirements page' : ''}`, { perigee, apogee } = d.orbit;
      for (const [low, high] of [[480e3, 480e3], [700e3, 700e3], [perigee, apogee + 100e3]]) {
        const mine = to(d, low, high), where = `${at}, ${low / 1e3} × ${high / 1e3} km`;
        expect(Math.abs(mine.orbit.inclination - d.orbit.inclination), where).toBeGreaterThan(0.01);
        expect(kindOf(mine, 'orbit.inclination'), where).not.toBe('yours');
        expect(kindOf(mine, 'orbit.apogee'), where).toBe('yours');
        // the height put back, the inclination says what it said
        expect(fieldOrigin(to(mine, perigee, apogee), 'orbit.inclination'), where).toEqual(fieldOrigin(d, 'orbit.inclination'));
      }
    }
  });

  it('still gives the student the inclination that they type, on an orbit that does not follow the Sun', () => {
    for (const d of [designFromTemplate('galileo', 'x', 'x'), withSso(designFromTemplate('sentinel2', 'x', 'x'), false)]) {
      const mine = withValue(d, 'orbit.inclination', 57);
      expect(mine.orbit.inclination, d.template).toBe(57);
      expect(kindOf(mine, 'orbit.inclination'), d.template).toBe('yours');
      expect(kindOf(withValue(mine, 'orbit.perigee', 600e3), 'orbit.inclination'), d.template).toBe('yours');
    }
  });

  it('is still so in the draft, in a saved design and in a file', () => {
    const d = opened('sentinel2');
    expect(satelliteDesignProblems(d)).toEqual([]);
    const back = restoreKeptSatellite(keptSatelliteText({ design: d, recordId: null, defaultName: '', date: '2026-12-31' }))!.design;
    const record = { id: 'r1', kind: 'satellite', name: d.name, created: '2026-12-31T00:00:00.000Z', updated: '2026-12-31T00:00:00.000Z', design: d } as DesignRecord<'satellite'>;
    const { input, issues } = parseDesignDocument(readDesignFileText(designFileText(designDocument(record))));
    expect(issues).toEqual([]);
    for (const [where, kept] of [['draft', back], ['file', input!.design as SatelliteDesign]] as const) {
      for (const p of WORKED) {
        expect(valueAt(kept, p), `${where} ${p}`).toBe(valueAt(d, p));
        expect(kindOf(kept, p), `${where} ${p}`).toBe('required');
      }
    }
    // starting again from the template leaves nothing of it
    const again = designFromTemplate('sentinel2', d.id, d.name);
    for (const p of WORKED) expect(kindOf(again, p), p).not.toBe('required');
  });

  it('has a mark of its own in three languages', () => {
    const key = Object.entries(th as Record<string, string>).find(([k, text]) => /^(build\.)?sat\./.test(k) && text === 'จากหน้าความต้องการ')?.[0];
    expect(key, 'the Thai mark').toBeTruthy();
    expect((en as Record<string, string>)[key!]).toMatch(/requirements/i);
    expect((ru as Record<string, string>)[key!]).toMatch(/требовани/i);
  });
});
