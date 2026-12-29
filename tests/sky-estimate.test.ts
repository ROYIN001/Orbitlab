/**
 * The estimate of a satellite's error as the page shows it (S20 Phase 5,
 * topic 7): which words an object of each kind gets, and the factors of the
 * objects' own element sets, which the catalogue does not wait for.
 */
import { describe, expect, it } from 'vitest';
import type { ElementSet } from '../src/orbit/tle';
import { elementsFromRecord } from '../src/orbit/omm';
import { skyObjects, type SkyObject } from '../src/orbit/real-sky';
import { uncertaintyAt } from '../src/orbit/uncertainty';
import { DEG } from '../src/physics/constants';
import { parseSnapshot, type Dataset, type DataProvider } from '../src/provider/data-provider';
import type { DatasetId, DatasetTypes } from '../src/provider/datasets';
import type { SatelliteCatalog } from '../src/provider/satellites';
import type { SetScatter } from '../src/provider/set-scatter';
import { en } from '../src/i18n/en';
import { estimateWords, RealSky } from '../src/ui/orbit/sky-panel';

const SNAP = Object.values(import.meta.glob('../public/data/satellites.json', { import: 'default', eager: true }) as Record<string, unknown>)[0];
const snapshot = parseSnapshot(SNAP, 'satellites');
const catalogue: Dataset<SatelliteCatalog> = { id: 'satellites', data: snapshot.data, asOf: snapshot.asOf, from: 'snapshot', source: snapshot.source };
const theos2 = catalogue.data.groups.find((g) => g.id === 'thai')!.sets.map(elementsFromRecord).find((e) => e.satnum === 58016)!;
const object = (change: Partial<ElementSet>, scatter?: SkyObject['scatter']): SkyObject => ({ ...skyObjects([{ ...theos2, ...change }], 'imported')[0], scatter });
const revs = (perDay: number) => perDay * 2 * Math.PI / 1440;

describe('the words of the estimate', () => {
  it('say what each kind of orbit was checked on, and what was not', () => {
    const own = [1.1, 2, 0.5] as const, GEO = revs(1.0027);
    const kinds: [string, SkyObject, string, string, string | null][] = [
      ['a low satellite with a history', object({}, own), 'unc.lead', 'unc.growth.own', 'unc.check.low'],
      ['one without', object({}), 'unc.lead', 'unc.growth.usual', null],
      ['debris with a history', object({ name: 'FENGYUN 1C DEB' }, own), 'unc.lead', 'unc.growth.own', 'unc.check.debris'],
      ['debris without', object({ name: 'FENGYUN 1C DEB' }), 'unc.lead', 'unc.growth.usual', 'unc.check.debris'],
      ['a GPS satellite', object({ name: 'GPS BIIF-8', noKozai: revs(2.0056), ecco: 0.005, inclo: 55 * DEG, bstar: 0 }, own), 'unc.lead.navigation', 'unc.growth.own', 'unc.check.navigation'],
      ['a geostationary one', object({ noKozai: GEO, inclo: 0.02 * DEG, bstar: 0 }, own), 'unc.lead', 'unc.growth.elsewhere', null],
      ['BeiDou\'s inclined ones as high', object({ noKozai: GEO, ecco: 0.004, inclo: 55 * DEG, bstar: 0 }), 'unc.lead', 'unc.growth.inclined', null],
      ['Molniya', object({ noKozai: revs(2.006), ecco: 0.74, inclo: 63.4 * DEG }), 'unc.lead', 'unc.growth.elsewhere', null],
    ];
    for (const [kind, o, lead, growth, check] of kinds) {
      expect(estimateWords(o), kind).toEqual({ lead, growth, check });
      for (const key of [lead, growth, check]) if (key) expect(en[key as keyof typeof en], key).toBeTruthy();
    }
  });
});

describe('the factors of the objects\' own sets', () => {
  it('are taken when they come, without the catalogue waiting for them', async () => {
    let send!: (v: Dataset<SetScatter>) => void, drawn = 0;
    const provider: DataProvider = {
      mode: 'offline',
      load<K extends DatasetId>(id: K): Promise<Dataset<DatasetTypes[K]>> {
        if (id === 'satellites') return Promise.resolve(catalogue as Dataset<DatasetTypes[K]>);
        if (id === 'setScatter') return new Promise<Dataset<SetScatter>>((r) => { send = r; }) as Promise<Dataset<DatasetTypes[K]>>;
        return Promise.reject(new Error('not in this test'));
      },
    };
    const sky = new RealSky({ level: () => 'explore', provider: () => provider, refresh: () => {}, refreshFacts: () => { drawn++; }, toPlayground: () => {} });
    await sky.ready();
    expect(sky.dataset).toBe(catalogue);
    const thai = () => (sky as unknown as { objects(source: string): SkyObject[] }).objects('thai').find((o) => o.el.satnum === 58016)!;
    const o = thai(), at = o.el.jdEpoch + o.el.jdEpochFrac + 3, usual = uncertaintyAt(o, at);
    expect(usual.growth).toBe('usual');
    send({ id: 'setScatter', asOf: catalogue.asOf, from: 'snapshot', source: catalogue.source, data: { to: catalogue.asOf, days: 30, factors: { 58016: [1, 3, 1] } } });
    await new Promise((r) => setTimeout(r, 0));
    // the list made before has them, and the facts are drawn again
    expect(thai()).toBe(o);
    expect(uncertaintyAt(o, at).growth).toBe('own');
    expect(uncertaintyAt(o, at).sigma.along).toBeGreaterThan(usual.sigma.along);
    expect(drawn).toBe(1);
  });
});
