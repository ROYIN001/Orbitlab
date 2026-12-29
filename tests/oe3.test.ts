import { describe, expect, it } from 'vitest';
import { exchange, type Catalogue, type ExchangeRequest } from '../src/orbit/oe-exchange';
import { simulate, type PropagationRequest } from '../src/orbit/oe-propagation';
import { parseOem, parseOpm } from '../src/astro/tools/odm';
import { isoOf } from '../src/astro/tools/calendar';
import { readElementFile } from '../src/orbit/omm';
import { skyObjects } from '../src/orbit/real-sky';
import { overflights } from '../src/orbit/overflights';
import { screenPair } from '../src/orbit/screening';
import { findPasses } from '../src/orbit/passes';
import { labels } from '../src/ui/orbit/oe3/text';
import iss from './fixtures/gp/iss.json?raw';
import sample from './fixtures/astro/tools/odm/base.opm?raw';
import segments from './fixtures/astro/tools/odm/reference.oem?raw';
import bad from './fixtures/astro/tools/odm/broken/not-ascending.oem?raw';

const el = readElementFile(iss).sets[0];
const start = el.jdEpoch + el.jdEpochFrac;
const catalogue: Catalogue = { el, group: 'stations', from: 'snapshot', provider: 'CelesTrak',
  asOf: '2026-09-26T16:10:54.609Z', fetched: '', partial: [], orientation: '' };
const input: PropagationRequest = { kind: 'numerical', el, jd: start, table: null, hours: 1.5,
  degree: 2, sun: true, moon: false, drag: false, radiation: false, tolerance: 1e-11, ratio: .02 };
const history = simulate(input, () => {});
const orbit = { action: 'orbit', catalogue, includeFile: false, result: { history, input, id: '1998-067A', deep: false },
  model: 0, index: 42, format: 'oem' } as const;
const file = (text: string) => new File([text], 'private.txt');
const read = (text: string, segment = 0) => ({ action: 'read', file: file(text), segment } as const);
async function prepared(p: ExchangeRequest['request']) {
  const r = await exchange(p);
  if ('error' in r) throw Error(JSON.stringify(r.error));
  return r;
}

describe('OE-3 exchange', () => {
  it.each([0, 1, 2])('round trips every vector and timestamp from OE-1 model %i', async model => {
    const f = await prepared({ ...orbit, model });
    const parsed = parseOem(f.body);
    if (!parsed.ok) throw Error(parsed.error.code);
    const g = parsed.value.segments[0];
    expect(g.metadata).toMatchObject({ objectId: '1998-067A', timeSystem: 'UTC', refFrame: 'GCRF' });
    expect(g.states.length).toBe(history.rows.length);
    for (const [i, s] of g.states.entries()) {
      expect([...Object.values(s.r), ...Object.values(s.v)]).toEqual(history.rows[i].states[model]);
      expect(isoOf(s.t, 3)).toBe(history.rows[i].utc);
    }
    const imported = await prepared(read(f.body));
    expect(imported.total).toBe(91);
    expect(imported.body.split('\r\n')).toHaveLength(93);
    expect(imported.body).not.toContain('private.txt');
  });
  it('exports just the selected OPM epoch, with the actual force switches', async () => {
    const f = await prepared({ ...orbit, format: 'opm' });
    const parsed = parseOpm(f.body);
    if (!parsed.ok) throw Error(parsed.error.code);
    const s = parsed.value.state;
    expect(isoOf(parsed.value.epoch, 3)).toBe(history.rows[42].utc);
    expect([...Object.values(s.r), ...Object.values(s.v)]).toEqual(history.rows[42].states[0]);
    expect(f.body).toContain('2x0 tol=1e-11 Sun');
    expect(f.body).not.toMatch(/NRLMSISE|Moon|SRP/);
  });
  it('uses the original file system and frame labels and quotes formula-like cells', async () => {
    const r = await prepared(read(sample.replace('= 3.0', '= 2.0').replace('= GCRF', '= TEME')
      .replace('= UTC', '= TAI').replace('= STATION', '= =SUM(1,2)')));
    expect(r.body).toContain('TEME,,TAI');
    expect(r.body).toContain('"\'=SUM(1,2)"');
    expect(r.body).toContain(',-7.062287242791493,');
    expect(r.total).toBe(1);
  });
  it('keeps segment boundaries and acceleration columns', async () => {
    const a = await prepared(read(segments)), b = await prepared(read(segments, 1));
    expect(a.segments).toBe(2);
    expect(a.body).not.toContain('ax_km_s2');
    expect(b.body).toContain('ax_km_s2');
    expect(a.first).not.toBe(b.first);
    expect(await exchange(read(segments, 2))).toMatchObject({ error: { code: 'empty-segment' } });
  });
  it('keeps the line number on a rejected file and caps size before parsing', async () => {
    expect(await exchange(read(bad))).toMatchObject({ error: { line: 14, code: 'not-ascending' } });
    expect(await exchange(read('CCSDS_OEM_VERS = 3.0\nORIGINATOR = ' + 'x'.repeat(250))))
      .toMatchObject({ error: { line: 2, code: 'bad-line' } });
    expect(await exchange(read('<xml/>'))).toMatchObject({ error: { code: 'not-an-odm' } });
    expect(await exchange(read(' '.repeat(2 ** 21 + 1)))).toMatchObject({ error: { code: 'limit' } });
  });
  it('requires explicit selection for private source data and hashes the original bytes', async () => {
    const p = { ...orbit, catalogue: { ...catalogue, group: 'imported', upload: file('abc') } };
    expect(await exchange(p)).toMatchObject({ error: { code: 'private' } });
    const digest = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    const f = await prepared({ ...p, includeFile: true });
    expect(f.body).toContain(digest);
    expect(f.body).not.toMatch(/private.txt|CelesTrak/);
    const g = await prepared({ ...orbit, catalogue: { ...catalogue, upload: file('abc') } });
    expect(g.body).not.toContain(digest);
    expect(await exchange({ action: 'near', catalogue: { ...catalogue, upload: file('abc') }, includeFile: false,
      result: { start, days: 1, within: 5000, radius: 10, list: [] } })).toMatchObject({ error: { code: 'private' } });
  });
  it('dates the fallback group separately from the online groups in a mixed catalogue', async () => {
    const mixed = { ...catalogue, from: 'online', partial: ['stations'], snapshotAsOf: catalogue.asOf,
      asOf: '2026-11-05T00:00:00Z', fetched: '2026-11-05T01:00:00Z' };
    const kvn = await prepared({ ...orbit, catalogue: mixed });
    expect(kvn.body).toContain('CelesTrak snapshot as of ' + catalogue.asOf);
    const csv = await prepared({ ...orbit, catalogue: mixed, format: 'csv' });
    expect(csv.body).not.toContain('2026-11-05');
    const [a] = skyObjects([el], 'stations');
    const [b] = skyObjects([{ ...el, satnum: 88888, nodeo: el.nodeo + .0001 }], 'thai');
    const list = screenPair(a, b, start, start + 1, 5000, 10);
    const near = await prepared({ action: 'near', catalogue: mixed, includeFile: false,
      result: { start, days: 1, within: 5000, radius: 10, list } });
    expect(near.source).toContain('CelesTrak online');
    expect(near.source).toContain('snapshot ' + catalogue.asOf + ' (stations)');
    expect(near.body).toContain([mixed.asOf, mixed.fetched, 'stations', catalogue.asOf].join(','));
  });
  it('rejects oversized free text before repeating it across CSV rows', async () => {
    const huge = 'x'.repeat(4097);
    const csv = { ...orbit, format: 'csv' } as const;
    expect(await exchange({ ...csv, catalogue: { ...catalogue, el: { ...el, name: huge } } }))
      .toMatchObject({ error: { code: 'bad-line' } });
    expect(await exchange({ ...csv, result: { ...orbit.result, id: huge } }))
      .toMatchObject({ error: { code: 'bad-line' } });
  });
  it('allows CSV for objects without a designator without making up an ID', async () => {
    const p = { ...orbit, result: { ...orbit.result, id: '' } };
    expect(await exchange(p)).toMatchObject({ error: { code: 'id' } });
    expect((await prepared({ ...p, format: 'csv' })).total).toBe(91);
  });
  it('exports complete Sky result lists past both display limits, with station and window', async () => {
    const [obj] = skyObjects([el], 'stations');
    const station = { lat: .24, lon: 1.75, h: 0, station: 'bangkok', minEl: 0, start };
    const passes = findPasses(obj, station, start, start + 3, 0, { refraction: true });
    const p = await prepared({ action: 'passes', catalogue, includeFile: false, result: { ...station, list: passes } });
    expect(p.body).toContain('bangkok');
    expect(p.body).toContain('until_utc');
    expect(p.total).toBe(passes.length);
    expect(p.total).toBeGreaterThan(12);
    const list = overflights(Array(12).fill(obj), station, start, start + 3, 0);
    const f = await prepared({ action: 'over', catalogue, includeFile: false, result: { ...station, list, days: 3 } });
    expect(f.total).toBeGreaterThan(40);
    expect(f.body.split('\r\n')).toHaveLength(list.length + 2);
    expect(f.sample).toHaveLength(21);
  });
  it('writes no companion that stays beyond the screening\'s own limit', async () => {
    // one satellite's own set moved along its orbit, by some 1 km and some 12 km: the page names both, the file holds what comes within 5 km
    const at = (deg: number, satnum: number) => skyObjects([{ ...el, satnum, name: 'AT ' + deg, mo: el.mo + deg * Math.PI / 180 }], 'imported')[0];
    const [self] = skyObjects([el], 'stations'), within = 5e3;
    const row = (deg: number, satnum: number) => screenPair(self, at(deg, satnum), start, start + 1, within, 10);
    const near = row(.01, 88888), far = row(.1, 88889);
    expect([...near, ...far].map(c => [c.along, c.approach.miss <= within])).toEqual([[true, true], [true, false]]);
    const request = (list: typeof near) => ({ action: 'near', catalogue, includeFile: false, result: { start, days: 1, within, radius: 10, list } } as const);
    const f = await prepared(request([...near, ...far]));
    expect(f.total).toBe(1);
    expect(f.body).toContain('AT 0.01');
    expect(f.body).not.toContain('AT 0.1');
    expect(await exchange(request(far))).toMatchObject({ error: { code: 'empty-segment' } });
  });
  it('has a label in all three languages for every panel string', () => {
    for (const entries of Object.values(labels)) {
      expect(entries).toHaveLength(3);
      expect(entries.every(s => s.trim())).toBe(true);
    }
  });
});
