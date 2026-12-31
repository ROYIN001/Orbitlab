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
 */
import { describe, expect, it } from 'vitest';
import { julianDate } from '../src/physics/orbital';
import { satelliteDesignProblems } from '../src/config/satellite-design';
import { DEFAULT_FORM, benchDesign, missionRequirements, templateDesign, tradeOptionsFor } from '../src/design/requirements-page';
import { tradeRow } from '../src/design/requirement-trades';
import { SATELLITE_FIELDS, designFromTemplate, fieldOrigin, keptSatelliteText, restoreKeptSatellite, valueAt, withValue } from '../src/design/satellite-model';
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
