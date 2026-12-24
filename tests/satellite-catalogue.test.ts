/**
 * The satellite catalogue as a dataset (roadmap R02): the bundled snapshot
 * (public/data/satellites.json, CelesTrak's answers of 2026-09-26), the parser
 * the online provider and the snapshot script share, CelesTrak asked at most
 * once in two hours, and the real satellites in it where their published
 * orbits put them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CacheStorageRecent, MemoryRecent, ONLINE_TIMEOUT_MS, ONLINE_TOTAL_MS, OfflineProvider, OnlineProvider, parseSnapshot, type Fetcher, type RecentCaches,
} from '../src/provider/data-provider';
import { DATASETS } from '../src/provider/datasets';
import {
  SATELLITES_MIN_INTERVAL_MS, SATELLITE_URLS, SAT_GROUPS, THAI_NORAD_IDS, parseCelestrakGp, refreshCelestrakGp, validOmm, type OmmRecord,
} from '../src/provider/satellites';
import { elementsFromRecord } from '../src/orbit/omm';
import { skyFacts, skyObjects, skyState } from '../src/orbit/real-sky';
import { THAI_SATELLITES } from '../src/data/thai-satellites';

const SNAPSHOT_FILE = import.meta.glob('../public/data/satellites.json', { import: 'default', eager: true }) as Record<string, unknown>;
const bundled = Object.values(SNAPSHOT_FILE)[0];
const BASE = 'https://example.github.io/Orbitlab/';
const SNAP_URL = new URL(DATASETS.satellites.snapshot, BASE).href;
const snap = parseSnapshot(bundled, 'satellites');
const group = (id: string) => snap.data.groups.find((g) => g.id === id)!.sets;

describe('the bundled catalogue (R02)', () => {
  it('holds every group, in order, dated by its newest element set', () => {
    expect(snap.data.groups.map((g) => g.id)).toEqual(SAT_GROUPS.map((g) => g.id));
    for (const g of snap.data.groups) expect(g.sets.length, g.id).toBeGreaterThan(0);
    const newest = Math.max(...snap.data.groups.flatMap((g) => g.sets.map((s) => Date.parse(`${s.EPOCH}Z`))));
    // a set dated ahead of the fetch does not date the catalogue after it was fetched (P3)
    expect(snap.asOf).toBe(new Date(Math.min(newest, Date.parse(snap.fetched))).toISOString());
    expect(Date.parse(snap.fetched)).toBeGreaterThanOrEqual(Date.parse(snap.asOf));
    expect(snap.source.url).toMatch(/^https:\/\/celestrak\.org\//);
  });

  it('has Thailand\'s six satellites in orbit, and each of O04\'s catalogue entries that is up', () => {
    expect(group('thai').map((s) => s.NORAD_CAT_ID).sort()).toEqual([...THAI_NORAD_IDS].sort());
    for (const s of THAI_SATELLITES.filter((x) => !x.reentered)) expect(THAI_NORAD_IDS, s.name).toContain(s.norad);
  });

  it('asks CelesTrak by name only for Thai satellites still in orbit', () => {
    // CelesTrak's SATCAT decay dates (read 2026-11-25): NAPA-2 (48963) and NAPA-1 (46320). A NAME= query whose objects
    // have all decayed answers 404 "No GP data found", and the refresh then keeps the whole Thai group from the snapshot
    const DECAYED: Record<number, string> = { 48963: '2026-07-05', 46320: '2026-11-02' };
    for (const s of THAI_SATELLITES) expect(s.reentered, s.name).toBe(DECAYED[s.norad]);
    for (const norad of Object.keys(DECAYED).map(Number)) expect(THAI_NORAD_IDS, `${norad}`).not.toContain(norad);
    const thai = SAT_GROUPS.find((g) => g.id === 'thai')!;
    for (const q of thai.queries.filter((x) => x.startsWith('NAME='))) {
      const name = q.slice('NAME='.length).toUpperCase();
      expect(THAI_SATELLITES.filter((s) => !s.reentered && s.name.toUpperCase().includes(name)).map((s) => s.name), q).not.toEqual([]);
    }
    for (const q of thai.queries.filter((x) => x.startsWith('CATNR='))) expect(Object.keys(DECAYED), q).not.toContain(q.slice('CATNR='.length));
  });

  it('keeps the debris group to Fengyun-1C\'s fragments, from its 1999 launch', () => {
    for (const s of group('debris')) {
      expect(s.OBJECT_NAME).toMatch(/^FENGYUN 1C/);
      expect(s.OBJECT_ID).toMatch(/^1999-025/);
    }
  });

  it('puts its satellites where their published orbits are (SGP4 at each set\'s epoch)', () => {
    const at = (norad: number) => {
      const rec = snap.data.groups.flatMap((g) => g.sets).find((s) => s.NORAD_CAT_ID === norad)!;
      const o = skyObjects([elementsFromRecord(rec)], 'thai')[0];
      const s = skyState(o, o.el.jdEpoch + o.el.jdEpochFrac);
      if (s.error !== 0) throw new Error(`error ${s.error}`);
      return { s, f: skyFacts(o) };
    };
    // the ISS: 51.6°, about 420 km (NASA)
    const iss = at(25544);
    expect(iss.f.inclination * 180 / Math.PI).toBeCloseTo(51.6, 0);
    expect(iss.s.alt).toBeGreaterThan(380e3);
    expect(iss.s.alt).toBeLessThan(440e3);
    // Thaicom 8 over its slot, 78.5° E (Thaicom), and geostationary
    const tc8 = at(41552);
    expect(Math.abs(tc8.s.lon * 180 / Math.PI - 78.5)).toBeLessThan(0.2);
    expect(Math.abs(tc8.s.lat * 180 / Math.PI)).toBeLessThan(0.2);
    expect(tc8.f.deepSpace).toBe(true);
    // THEOS-2: sun-synchronous at 621 km, 97.9° (eoPortal, O04)
    const t2 = at(58016);
    expect(t2.f.inclination * 180 / Math.PI).toBeCloseTo(97.9, 0);
    expect((t2.f.perigeeAlt + t2.f.apogeeAlt) / 2 / 1000).toBeGreaterThan(610);
    expect((t2.f.perigeeAlt + t2.f.apogeeAlt) / 2 / 1000).toBeLessThan(635);
    // every GPS satellite goes round twice a sidereal day
    const gps = group('gnss').filter((s) => /^GPS /.test(s.OBJECT_NAME));
    expect(gps.length).toBeGreaterThan(20);
    for (const rec of gps) {
      const f = skyFacts(skyObjects([elementsFromRecord(rec)], 'gnss')[0]);
      expect(Math.abs(f.period - 86164.1 / 2), rec.OBJECT_NAME).toBeLessThan(120);
    }
  });
});

/** CelesTrak's answers, one set each (the groups' queries in order). */
const REC = (norad: number, name = `SAT ${norad}`): OmmRecord => ({
  OBJECT_NAME: name, OBJECT_ID: '2000-001A', EPOCH: '2026-09-26T09:35:46.493952', MEAN_MOTION: 15.5, ECCENTRICITY: 0.0007,
  INCLINATION: 51.6, RA_OF_ASC_NODE: 159.2, ARG_OF_PERICENTER: 184.2, MEAN_ANOMALY: 175.9, EPHEMERIS_TYPE: 0,
  CLASSIFICATION_TYPE: 'U', NORAD_CAT_ID: norad, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 58744, BSTAR: 0.00059, MEAN_MOTION_DOT: 0.0003,
  MEAN_MOTION_DDOT: 0,
});
const answersFor = (): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  let k = 0;
  for (const g of SAT_GROUPS) {
    for (const q of g.queries) {
      const url = SATELLITE_URLS[k++];
      // the Thai name queries also find satellites that are not in the list
      out[url] = g.id === 'thai' ? [REC(58016), REC(22931, `other ${q}`)] : [REC(1000 + k), REC(1000 + k)];
    }
  }
  return out;
};

function fakeFetch(answers: Record<string, unknown>): Fetcher & { asked: string[] } {
  const asked: string[] = [];
  const f = (async (url: string) => {
    asked.push(url);
    const a = answers[url];
    if (a === undefined) return { ok: false, status: 404, json: async () => ({}) };
    if (typeof a === 'number') return { ok: false, status: a, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => structuredClone(a) };
  }) as unknown as Fetcher & { asked: string[] };
  f.asked = asked;
  return f;
}

describe('the catalogue from CelesTrak\'s answers', () => {
  it('keeps each group\'s sets once, sorted, Thailand\'s by number only', () => {
    const answers = answersFor();
    const { data } = parseCelestrakGp(SATELLITE_URLS.map((u) => answers[u]));
    expect(data.groups.find((g) => g.id === 'thai')!.sets.map((s) => s.NORAD_CAT_ID)).toEqual([58016]);
    expect(data.groups.find((g) => g.id === 'stations')!.sets).toHaveLength(1);
    expect(DATASETS.satellites.valid(data)).toBe(true);
  });

  it('throws — so online falls back — on anything but lists of element sets, or on an empty group', () => {
    const answers = SATELLITE_URLS.map((u) => answersFor()[u]);
    expect(() => parseCelestrakGp(answers.slice(1))).toThrow('answers');
    expect(() => parseCelestrakGp(answers.map((a, k) => (k === 0 ? 'No GP data found' : a)))).toThrow('stations: not a list');
    expect(() => parseCelestrakGp(answers.map((a, k) => (k === 0 ? [] : a)))).toThrow('stations: no element sets');
    expect(() => parseCelestrakGp(answers.map((a, k) => (k === 0 ? [{ ...REC(1), MEAN_MOTION: 'x' }] : a)))).toThrow('keywords');
    expect(validOmm({ ...REC(1), ECCENTRICITY: 1 })).toBe(false);
    expect(validOmm({ ...REC(1), EPOCH: '2026-09-26' })).toBe(false);
  });

  // since NAPA-1 re-entered (2026-11-02) CelesTrak answers NAME=NAPA with 404 "No GP data found", and that one
  // query kept the whole snapshot of 2026-09-26 in every Pages build from 2026-11-03
  it('keeps the snapshot\'s group only where a query found nothing, and the rest fresh (the snapshot script, P2.5)', () => {
    const a = answersFor();
    const all = SATELLITE_URLS.map((u) => a[u]);
    const fresh = parseCelestrakGp(all).data;
    const owner = SAT_GROUPS.flatMap((g) => g.queries.map(() => g.id));
    for (let k = 0; k < all.length; k++) {
      const { data, parts } = refreshCelestrakGp(all.map((x, i) => (i === k ? null : x)), () => snap.data);
      expect(parts, SATELLITE_URLS[k]).toEqual([owner[k]]);
      expect(data.groups, SATELLITE_URLS[k]).toEqual(fresh.groups.map((g, gi) => (g.id === owner[k] ? snap.data.groups[gi] : g)));
      expect(DATASETS.satellites.valid(data)).toBe(true);
    }
    // every query answered: parsed as before, the snapshot not read
    let read = 0;
    expect(refreshCelestrakGp(all, () => { read++; return snap.data; })).toEqual({ ...parseCelestrakGp(all), parts: [] });
    expect(read).toBe(0);
  });
});

// Pages runs of 2026-12-11 stopped on a CelesTrak element set whose epoch was after the fetch: the "data as of"
// is the newest reading, but never a moment after the data were fetched
describe('the catalogue dated no later than its fetch (P3)', () => {
  it('online: a set dated ahead of the answer dates the catalogue at the fetch', async () => {
    const epoch = Date.parse(`${REC(1).EPOCH}Z`);
    for (const [now, asOf] of [[epoch - 60_000, epoch - 60_000], [epoch + 60_000, epoch]]) {
      const net = fakeFetch({ ...answersFor(), [SNAP_URL]: bundled });
      const set = await new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, new MemoryRecent(), () => now).load('satellites');
      expect(set.from).toBe('online');
      expect(set.asOf).toBe(new Date(asOf).toISOString());
    }
  });

  it('online, kept from an earlier fetch: dated at that fetch, however often it is loaded again', async () => {
    const epoch = Date.parse(`${REC(1).EPOCH}Z`);
    const fetched = epoch - 3_600_000;
    let now = fetched;
    const net = fakeFetch({ ...answersFor(), [SNAP_URL]: bundled });
    const provider = new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, new MemoryRecent(), () => now);
    const first = await provider.load('satellites');
    // half an hour on, before the epoch, then past it: the same answers, so the same date
    for (now of [fetched + 1_800_000, epoch + 1_800_000]) {
      const again = await provider.load('satellites');
      expect(again.fetched).toBe(new Date(fetched).toISOString());
      expect(again.asOf).toBe(new Date(fetched).toISOString());
      expect(again.asOf).toBe(first.asOf);
    }
    expect(net.asked).toHaveLength(SATELLITE_URLS.length);
  });

  it('online, part kept and part fetched now: dated by its newest set, no later than the newest fetch', async () => {
    const epoch = Date.parse(`${REC(1).EPOCH}Z`);
    // the first list fails once, so the next load has eight answers kept from then and one of its own
    for (const [at, asOf] of [[epoch - 60_000, epoch - 60_000], [epoch + 60_000, epoch]]) {
      let now = epoch - 3_600_000, down = true;
      const answers = fakeFetch({ ...answersFor(), [SNAP_URL]: bundled });
      const net = (async (url: string, init: Parameters<Fetcher>[1]) => {
        if (down && url === SATELLITE_URLS[0]) throw new TypeError('Failed to fetch');
        return answers(url, init);
      }) as Fetcher;
      const provider = new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, new MemoryRecent(), () => now);
      expect((await provider.load('satellites')).partial?.parts).toEqual(['stations']);
      down = false;
      now = at;
      const set = await provider.load('satellites');
      expect(set.partial).toBeUndefined();
      expect(set.fetched).toBe(new Date(epoch - 3_600_000).toISOString());
      expect(set.asOf).toBe(new Date(asOf).toISOString());
    }
  });

  it('snapshot: dated at its fetch where its newest set is later, and as written otherwise', async () => {
    const newest = Date.parse(snap.asOf);
    for (const [fetched, asOf] of [[newest - 3_600_000, newest - 3_600_000], [newest, newest], [newest + 3_600_000, newest]]) {
      const file = { ...snap, fetched: new Date(fetched).toISOString() };
      expect(parseSnapshot(file, 'satellites').asOf).toBe(new Date(asOf).toISOString());
      const net = fakeFetch({ [SNAP_URL]: file });
      const set = await new OfflineProvider(BASE, net).load('satellites');
      expect(set.asOf).toBe(new Date(asOf).toISOString());
      expect(set.data).toEqual(snap.data);
    }
  });
});

describe('CelesTrak asked at most once in two hours (R02)', () => {
  it('uses the answers of less than two hours ago, and says when they were fetched', async () => {
    let now = Date.parse('2026-09-26T12:00:00Z');
    const net = fakeFetch({ ...answersFor(), [SNAP_URL]: bundled });
    const recent = new MemoryRecent();
    const provider = new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, recent, () => now);
    const first = await provider.load('satellites');
    expect(first.from).toBe('online');
    expect(first.fetched).toBeUndefined();
    expect(net.asked).toHaveLength(SATELLITE_URLS.length);
    now += SATELLITES_MIN_INTERVAL_MS - 60_000;
    const again = await provider.load('satellites');
    expect(net.asked).toHaveLength(SATELLITE_URLS.length);
    expect(again.from).toBe('online');
    expect(again.fetched).toBe('2026-09-26T12:00:00.000Z');
    expect(again.data).toEqual(first.data);
    now += 120_000;
    await provider.load('satellites');
    expect(net.asked).toHaveLength(2 * SATELLITE_URLS.length);
    // space weather has no such rule: asked every time
    expect(DATASETS.spaceWeather.minIntervalMs).toBeUndefined();
  });

  it('does not ask again after a refusal, and falls back to the snapshot saying why', async () => {
    let now = Date.parse('2026-09-26T12:00:00Z');
    const answers = { ...answersFor(), [SATELLITE_URLS[0]]: 403, [SNAP_URL]: bundled };
    const net = fakeFetch(answers);
    const provider = new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, new MemoryRecent(), () => now);
    const first = await provider.load('satellites');
    expect(first.from).toBe('snapshot');
    expect(first.fallback).toMatch(/celestrak\.org answered 403/);
    const asked = net.asked.filter((u) => u === SATELLITE_URLS[0]).length;
    now += 3600_000;
    const second = await provider.load('satellites');
    expect(net.asked.filter((u) => u === SATELLITE_URLS[0]).length).toBe(asked);
    expect(second.fallback).toMatch(/not asked again before 2026-09-26T14:00:00\.000Z/);
  });

  it('keeps the snapshot\'s group where one list could not be read, and says which (P2.5)', async () => {
    const answers = answersFor();
    // a page cannot read an answer without the cross-origin header: fetch throws
    const net = (async (url: string) => {
      if (url === SATELLITE_URLS[0]) throw new TypeError('Failed to fetch');
      return fakeFetch({ ...answers, [SNAP_URL]: bundled })(url, { signal: new AbortController().signal });
    }) as unknown as Fetcher;
    const set = await new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, new MemoryRecent()).load('satellites');
    expect(set.from).toBe('online');
    expect(set.partial).toEqual({ parts: ['stations'], reason: 'Failed to fetch', snapshotAsOf: snap.asOf });
    expect(set.data.groups[0]).toEqual(snap.data.groups[0]);
    expect(set.data.groups.find((g) => g.id === 'thai')!.sets.map((r) => r.NORAD_CAT_ID)).toEqual([58016]);
    expect(DATASETS.satellites.valid(set.data)).toBe(true);
  });

  it('asks nothing more of a host once it refuses (P2.5)', async () => {
    const answers = { ...answersFor(), [SATELLITE_URLS[2]]: 403, [SNAP_URL]: bundled };
    const net = fakeFetch(answers);
    const set = await new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, new MemoryRecent()).load('satellites');
    expect(net.asked.filter((u) => u.startsWith('https://celestrak.org/'))).toEqual(SATELLITE_URLS.slice(0, 3));
    // what came before the refusal is used; the rest is the snapshot's
    expect(set.from).toBe('online');
    expect(set.partial!.reason).toMatch(/celestrak\.org answered 403/);
    expect(set.partial!.parts).toEqual(SAT_GROUPS.slice(1).map((g) => g.id));
  });

  it('loses only its own group to a list that is not there, asked for or kept from before', async () => {
    const net = fakeFetch({ ...answersFor(), [SATELLITE_URLS[0]]: 404, [SNAP_URL]: bundled });
    const provider = new OnlineProvider(new OfflineProvider(BASE, net), net, 1000, new MemoryRecent());
    for (const why of [/^celestrak\.org answered 404$/, /^celestrak\.org answered 404; not asked again before /]) {
      const set = await provider.load('satellites');
      expect(set.partial!.parts).toEqual([SAT_GROUPS[0].id]);
      expect(set.partial!.reason).toMatch(why);
    }
    expect(net.asked.filter((u) => u.startsWith('https://celestrak.org/'))).toEqual(SATELLITE_URLS);
    // kept alone, it does not stop the others from being asked for
    const recent = new MemoryRecent(), again = fakeFetch({ ...answersFor(), [SNAP_URL]: bundled });
    await recent.put(SATELLITE_URLS[0], { at: Date.now() - 60_000, status: 404 });
    const set = await new OnlineProvider(new OfflineProvider(BASE, again), again, 1000, recent).load('satellites');
    expect([set.from, set.partial!.parts]).toEqual(['online', [SAT_GROUPS[0].id]]);
    expect(again.asked.filter((u) => u.startsWith('https://celestrak.org/'))).toEqual(SATELLITE_URLS.slice(1));
  });

  // live test of 2026-12-23: CelesTrak took a second or more for each list, asked one after another, and one limit of
  // 8 s for all eight sent online mode back to the bundled data every first time
  describe('a slow CelesTrak', () => {
    /** Answers each list after `ms` (Infinity: never) and the bundled files at once; `asked` holds the lists asked for. */
    function slow(ms: (k: number) => number, recent = new MemoryRecent()) {
      const answers = answersFor(), asked: string[] = [];
      let inFlight = 0, most = 0;
      const net = ((url: string, { signal }: { signal: AbortSignal }) => {
        if (url === SNAP_URL) return signal.aborted ? Promise.reject(signal.reason) : Promise.resolve({ ok: true, status: 200, json: async () => structuredClone(bundled) });
        const k = SATELLITE_URLS.indexOf(url);
        asked.push(url);
        most = Math.max(most, ++inFlight);
        return new Promise((resolve, reject) => {
          const timer = Number.isFinite(ms(k)) ? setTimeout(() => { inFlight--; resolve({ ok: true, status: 200, json: async () => structuredClone(answers[url]) }); }, ms(k)) : undefined;
          signal.addEventListener('abort', () => { clearTimeout(timer); inFlight--; reject(signal.reason); }, { once: true });
        });
      }) as unknown as Fetcher;
      return { asked, most: () => most, provider: new OnlineProvider(new OfflineProvider(BASE, net), net, ONLINE_TIMEOUT_MS, recent) };
    }
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });
    const done = (p: Promise<unknown>) => { let is = false; const end = () => { is = true; }; p.then(end, end); return () => is; };

    it('has 8 s for each list, not for all of them', async () => {
      const { asked, most, provider } = slow(() => 1500);
      const load = provider.load('satellites');
      await vi.advanceTimersByTimeAsync(1500 * SATELLITE_URLS.length);
      const set = await load;
      expect(1500 * SATELLITE_URLS.length).toBeGreaterThan(ONLINE_TIMEOUT_MS);
      expect(set.from).toBe('online');
      expect(set.fallback).toBeUndefined();
      expect(set.partial).toBeUndefined();
      expect(asked).toEqual(SATELLITE_URLS);
      expect(most()).toBe(1);
    });

    it('keeps the lists read before one that never comes, and asks for no more', async () => {
      const { asked, provider } = slow((k) => (k === 5 ? Infinity : 1500));
      const load = provider.load('satellites');
      await vi.advanceTimersByTimeAsync(5 * 1500 + ONLINE_TIMEOUT_MS);
      const set = await load;
      expect(set.from).toBe('online');
      expect(set.partial!.reason).toBe('no answer within 8 s');
      expect(asked).toEqual(SATELLITE_URLS.slice(0, 6));
      const owner = SAT_GROUPS.flatMap((g) => g.queries.map(() => g.id));
      expect(set.partial!.parts).toEqual([...new Set(owner.slice(5))]);
      expect(DATASETS.satellites.valid(set.data)).toBe(true);
    });

    it('gives up a host that never answers after one question, as before', async () => {
      const { asked, provider } = slow(() => Infinity);
      const load = provider.load('satellites');
      await vi.advanceTimersByTimeAsync(ONLINE_TIMEOUT_MS);
      const set = await load;
      expect(set).toMatchObject({ from: 'snapshot', fallback: 'no answer within 8 s' });
      expect(asked).toEqual(SATELLITE_URLS.slice(0, 1));
    });

    it('uses the lists kept from less than two hours ago though the first one never comes', async () => {
      const recent = new MemoryRecent(), answers = answersFor();
      for (const url of SATELLITE_URLS.slice(1)) await recent.put(url, { at: Date.now() - 60_000, body: structuredClone(answers[url]) });
      const { asked, provider } = slow(() => Infinity, recent);
      const load = provider.load('satellites');
      await vi.advanceTimersByTimeAsync(ONLINE_TIMEOUT_MS);
      const set = await load;
      expect(set.from).toBe('online');
      expect(set.partial).toMatchObject({ parts: [SAT_GROUPS[0].id], reason: 'no answer within 8 s' });
      expect(asked).toEqual(SATELLITE_URLS.slice(0, 1));
    });

    it('ends within 30 s however slow the lists are, with those read by then', async () => {
      const { asked, provider } = slow(() => 7000);
      const load = provider.load('satellites');
      await vi.advanceTimersByTimeAsync(ONLINE_TOTAL_MS);
      const set = await load;
      expect(set.from).toBe('online');
      expect(set.partial!.reason).toBe('no answer within 30 s');
      expect(asked).toEqual(SATELLITE_URLS.slice(0, 5));
    });

    it('asks once for two callers at the same moment, and answers the one that stays', async () => {
      const { asked, provider } = slow(() => 1500);
      const sky = provider.load('satellites');
      const closed = new AbortController();
      const dialog = provider.load('satellites', closed.signal);
      const third = provider.load('satellites', new AbortController().signal);
      await vi.advanceTimersByTimeAsync(3000);
      const refused = expect(dialog).rejects.toThrow('closed');
      closed.abort(new Error('closed'));
      await refused;
      await vi.advanceTimersByTimeAsync(1500 * SATELLITE_URLS.length - 3000);
      expect(await third).toBe(await sky);
      expect((await sky).from).toBe('online');
      expect(asked).toEqual(SATELLITE_URLS);
    });

    it('stops when its last caller does, and a later caller starts afresh', async () => {
      const { asked, provider } = slow(() => 1500);
      const a = new AbortController(), b = new AbortController();
      const first = provider.load('satellites', a.signal), second = provider.load('satellites', b.signal);
      const ends = Promise.all([expect(first).rejects.toThrow('a left'), expect(second).rejects.toThrow('b left')]);
      await vi.advanceTimersByTimeAsync(2000);
      a.abort(new Error('a left'));
      b.abort(new Error('b left'));
      const later = provider.load('satellites');
      const over = done(later);
      await ends;
      // the first list was read; the second was cut off and is asked for again
      await vi.advanceTimersByTimeAsync(1500 * (SATELLITE_URLS.length - 1));
      expect(over()).toBe(true);
      expect((await later).from).toBe('online');
      expect(asked).toEqual([...SATELLITE_URLS.slice(0, 2), ...SATELLITE_URLS.slice(1)]);
      await expect(provider.load('satellites', AbortSignal.abort(new Error('gone')))).rejects.toThrow('gone');
    });
  });

  it('keeps the answers across reloads in the browser\'s Cache Storage, and in memory without one', async () => {
    const store = new Map<string, string>();
    const caches: RecentCaches = {
      open: async () => ({
        match: async (url: string) => (store.has(url) ? { json: async () => JSON.parse(store.get(url)!) } : undefined),
        put: async (url: string, res: Response) => { store.set(url, await res.text()); },
      }),
    };
    await new CacheStorageRecent(caches).put('https://celestrak.org/x', { at: 5, body: [1, 2] });
    expect(await new CacheStorageRecent(caches).get('https://celestrak.org/x')).toEqual({ at: 5, body: [1, 2], status: undefined });
    const none = new CacheStorageRecent(null);
    await none.put('u', { at: 1, status: 403 });
    expect(await none.get('u')).toEqual({ at: 1, status: 403 });
    const broken = new CacheStorageRecent({ open: async () => { throw new Error('denied'); } });
    await broken.put('u', { at: 2, body: 'kept' });
    expect(await broken.get('u')).toEqual({ at: 2, body: 'kept' });
  });
});
