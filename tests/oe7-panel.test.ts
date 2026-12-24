/**
 * OE-7's panel and the check of its job's reply (docs/development/plan/S20-3B-OE7.md, section 9, "The panel and the
 * journey", and row W7 of its acceptance set): the three languages' texts, the distance format, and what
 * `runOrbitTool` takes and refuses of a reply, with a stub in place of the worker. The replies are the job's own, of
 * the `station` history of tests/fixtures/astro/tools/history/orekit-history.json.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import historyFixture from './fixtures/astro/tools/history/orekit-history.json';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { carryUncertainty, type Carried, type UncertaintyRequest } from '../src/orbit/oe-uncertainty';
import { HOURS, intervalOf } from '../src/orbit/oe-uncertainty-data';
import { parseTle, type ElementSet } from '../src/orbit/tle';
import { elementsFromRecord } from '../src/orbit/omm';
import { ballisticFromDecayRate } from '../src/orbit/ballistic';
import { ECSS_LEVELS } from '../src/astro/base/activity';
import { LONG, decades, distance, inwardOf, longAt, longFrom } from '../src/ui/orbit/oe7/plot';
import { RATIOS, enough, ratioNear, requestOf, type Choices } from '../src/ui/orbit/oe7/request';
import { setsOf, text } from '../src/ui/orbit/oe7/text';
import { uncertaintyTitle } from '../src/ui/orbit/oe7/title';

const LANGUAGES = ['en', 'ru', 'th'];
const STATION: ElementSet[] = (historyFixture as unknown as { histories: { name: string; lines: string[][] }[] }).histories
  .find(h => h.name === 'station')!.lines.map(([a, b]) => parseTle(a, b).elements!);
const NEWEST = STATION[STATION.length - 1];
const settings = {
  kind: 'uncertainty', el: NEWEST, table: null, hours: 6, sun: false, moon: false, drag: false, radiation: false, ratio: .02,
} as const;
/** Row W1's first request: typed figures, the central field alone. */
const typed: UncertaintyRequest = {
  ...settings, jd: NEWEST.jdEpoch + NEWEST.jdEpochFrac + .3, degree: 0, first: { sigmas: [107, 308, 169], growth: 1500 },
};
/** Row W2's first request, and row W3's: the newest set with `earlier` of the sets before it (all of them by default). */
const history = (earlier = STATION.length - 1): UncertaintyRequest => ({
  ...settings, jd: NaN, degree: 2, first: { sets: [...STATION.slice(STATION.length - 1 - earlier, -1), NEWEST], windowDays: null },
});

/** The low object of the live test of 2026-12-23: 224 x 242 km, CelesTrak's set of that day. */
const MODULE = elementsFromRecord({
  OBJECT_NAME: 'SZ-21 MODULE', OBJECT_ID: '2025-246C', EPOCH: '2026-12-23T05:37:35.084640', MEAN_MOTION: 16.15790715, ECCENTRICITY: 0.0013486,
  INCLINATION: 41.4599, RA_OF_ASC_NODE: 188.1669, ARG_OF_PERICENTER: 310.6434, MEAN_ANOMALY: 49.3251, EPHEMERIS_TYPE: 0,
  CLASSIFICATION_TYPE: 'U', NORAD_CAT_ID: 66515, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 6381, BSTAR: 0.00024256, MEAN_MOTION_DOT: 0.00362259,
  MEAN_MOTION_DDOT: 7.7689e-05,
});
/** That object with the most drag the tool offers: down in under a day. */
const falling = (hours: number, ratio = .05): UncertaintyRequest => ({
  ...typed, el: MODULE, jd: MODULE.jdEpoch + MODULE.jdEpochFrac + .7, hours, degree: 2, drag: true, ratio,
});

class WorkerStub extends EventTarget {
  static active: WorkerStub;
  constructor() { super(); WorkerStub.active = this; }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: unknown }) => void;
}

describe('OE-7 panel', () => {
  it('has every text in each of the three languages, with the same keys and no empty string', () => {
    expect(Object.keys(uncertaintyTitle).sort()).toEqual(LANGUAGES);
    expect(Object.values(uncertaintyTitle).every(s => s.trim().length > 0)).toBe(true);
    expect(Object.keys(text).sort()).toEqual(LANGUAGES);
    const keys = Object.keys(text.en).sort();
    expect(keys.length).toBeGreaterThan(40);
    for (const words of Object.values(text)) {
      expect(Object.keys(words).sort()).toEqual(keys);
      for (const [key, value] of Object.entries(words) as [string, string | readonly string[]][]) {
        const strings = typeof value === 'string' ? [value] : value;
        // The three axes are the one text that is a list: the cards, the inputs and the table's rows.
        expect(strings, key).toHaveLength(key === 'axes' ? 3 : 1);
        expect(strings.every(s => typeof s === 'string' && s.trim().length > 0), key).toBe(true);
      }
      expect(words.few).toContain('{n}');
    }
  });

  it('says of a message and of a fit that cannot be chosen what to do first', () => {
    for (const words of [text.th, text.en, text.ru]) {
      expect(new Set([words.noMessage, words.noRates, words.indefinite, words.noFit]).size).toBe(4);
      expect(words.downFit).toContain('{b}');
      expect(words.fitNote).toContain('{at}');
      expect(words.messageNote).toContain('{at}');
    }
  });

  it('prints a distance with three or four figures, in metres under a kilometre', () => {
    expect([0, .172, 3.74, 66.3, 91, 99.96, 100, 107, 999.4, 999.96, 1000, 1547, 7295, 123456, 999999, 1e6, 1234567, 9999600, 12345678].map(distance)).toEqual([
      '0.00 m', '0.172 m', '3.74 m', '66.3 m', '91.0 m', '100 m', '100.0 m', '107.0 m', '999.4 m', '1000 m', '1.000 km', '1.547 km', '7.295 km',
      '123.5 km', '1000 km', '1000 km', '1235 km', '10000 km', '12346 km',
    ]);
  });

  it('counts sets with the noun in the form the number asks for', () => {
    expect([1, 2, 15].map(n => setsOf(n, text.en))).toEqual(['1 set', '2 sets', '15 sets']);
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 112].map(n => setsOf(n, text.ru))).toEqual([
      '1 набор', '2 набора', '4 набора', '5 наборов', '11 наборов', '12 наборов', '14 наборов', '21 набор', '22 набора', '25 наборов',
      '101 набор', '112 наборов']);
    expect([1, 3].map(n => setsOf(n, text.th))).toEqual(['1 ชุด', '3 ชุด']);
    expect(text.en.few.replace('{n}', setsOf(2, text.en))).toBe('Only 2 sets could be used. At least 3 usable earlier sets are needed.');
  });

  it('draws the red region from the first row whose cloud is too long, the first row included, and inward from one revolution', () => {
    const row = (t: number, size: number) => ({ t, utc: '', linear: [1, 1, 1], rates: [0, 0, 0], curved: [1, 1, 1], inward: -2.5, size });
    // Royin's answer of 17 Dec 2026 (docs/DECISIONS.md): the warning is red over 10 % of the orbit's radius.
    expect(LONG).toBe(0.1);
    expect(longFrom([row(0, LONG * 1.5), row(300, LONG * 2)])).toBe(0);
    expect(longFrom([row(0, LONG), row(300, LONG * 1.01)])).toBe(1);
    expect(longFrom([row(0, 0), row(300, LONG)])).toBe(-1);
    expect([inwardOf(row(5399, 0), 5400, 'young'), inwardOf(row(5400, 0), 5400, 'young')]).toEqual(['young', '2.50 m']);
    // Typed figures so small that every carried number is 0 still give a scale.
    expect(decades([{ ...row(0, 0), linear: [0, 0, 0], curved: [0, 0, 0] }])).toEqual({ low: -1, high: 0 });
    expect(decades([{ ...row(0, 0), linear: [107, 0, 0], curved: [107, 1540, 171] }])).toEqual({ low: 2, high: 4 });
  });

  it('asks the job with the figures as typed and the choices of the form', () => {
    const reading = { jd: typed.jd, elements: NEWEST, table: null, sets: STATION };
    const choices: Choices = { span: 1, gravity: 3, ratio: 1, window: 3, sun: true, moon: false, radiation: true, drag: false, history: false, typed: [107, 308, 169, 1500] };
    expect(requestOf(reading, choices)).toEqual({
      kind: 'uncertainty', jd: typed.jd, el: NEWEST, table: null, hours: 24, degree: 20, sun: true, moon: false, radiation: true, drag: false,
      ratio: .01, first: { sigmas: [107, 308, 169], growth: 1500 },
    });
    expect([0, 1, 2, 3].map(gravity => requestOf(reading, { ...choices, gravity })!.degree)).toEqual([0, 2, 4, 20]);
    expect([0, 1, 2, 3].map(span => requestOf(reading, { ...choices, span })!.hours)).toEqual([6, 24, 72, 168]);
    expect([0, 1, 2, 3].map(ratio => requestOf(reading, { ...choices, ratio })!.ratio)).toEqual([.005, .01, .02, .05]);
    expect([0, 1, 2, 3].map(window => requestOf(reading, { ...choices, history: true, window })!.first))
      .toEqual([7, 14, 30, null].map(windowDays => ({ sets: STATION, windowDays })));
    for (const bad of [[0, 308, 169, 1500], [107, 308, 169, 0], [107, NaN, 169, 1500], [107, 308, 169, -1], [107, 308, Infinity, 1500]]) {
      expect(requestOf(reading, { ...choices, typed: bad }), String(bad)).toBeNull();
      // Typed figures are not read when the history is chosen.
      expect(requestOf(reading, { ...choices, typed: bad, history: true })).not.toBeNull();
    }
    expect([STATION.slice(0, 3), STATION.slice(0, 4)].map(enough)).toEqual([false, true]);
  });

  // live test of 2026-12-23: the warning went away again at later samples, while the red region ran on to the end
  it('keeps the warning of a long cloud on every sample from the first long one on, as the red region', () => {
    const rows = [.05, .12, .08, .2].map((size, i) => ({ t: 300 * i, utc: '', linear: [1, 1, 1], rates: [0, 0, 0], curved: [1, 1, 1], inward: 0, size }));
    expect(rows.map((_, i) => longAt(rows, i))).toEqual([false, true, true, true]);
    expect(rows.map((_, i) => longAt([rows[0], rows[2]], i))).toEqual([false, false, false, false]);
  });

  // live test of 2026-12-23: the drag set at first was about four times what the element set itself shows
  it('starts from the area per unit mass nearest to the drag the element set shows, and from 0.010 where it shows none', () => {
    // by ratio, with the C_D of 2.2 the job flies with
    expect([.0044, .011, .022, .044, .11, 1].map(b => RATIOS[ratioNear(b)])).toEqual(['0.005', '0.005', '0.010', '0.020', '0.050', '0.050']);
    expect(RATIOS[ratioNear(null)]).toBe('0.010');
    expect(RATIOS[ratioNear(ballisticFromDecayRate(MODULE, ECSS_LEVELS.moderate))]).toBe('0.005');
  });

  it('shares the spans and their intervals between the page and the worker', () => {
    expect([...HOURS]).toEqual([6, 24, 72, 168]);
    expect(HOURS.map(intervalOf)).toEqual([300, 600, 1800, 3600]);
    expect(HOURS.map(h => 1 + h * 3600 / intervalOf(h))).toEqual([73, 145, 145, 169]);
  });
});

// live test of 2026-12-23: a week of this object failed after 15 s with "try a shorter duration", a day of it with more
// drag was still running after 170 s, and neither said that it comes down
describe('OE-7 on an object that comes down within the span', () => {
  const day = carryUncertainty(falling(24), () => { throw new Error('the 25 flights were begun'); });

  it('says when, without the 25 flights, and gives no rows', () => {
    expect(day).toMatchObject({ rows: [], interval: 600, quality: 'none', period: 0, history: null });
    expect(day.down! / 3600).toBeGreaterThan(12);
    expect(day.down! / 3600).toBeLessThan(20);
    // a longer span does not change when it falls; less air resistance puts it off
    expect(carryUncertainty(falling(168), () => {}).down).toBeCloseTo(day.down!, -2);
    const slower = carryUncertainty(falling(168, .02), () => {}).down!;
    expect(slower).toBeGreaterThan(day.down! * 2);
  });

  it('carries the cloud as before over a span that ends in orbit, and where no drag is flown', () => {
    const short = carryUncertainty(falling(6), () => {});
    expect(short.down).toBeUndefined();
    expect(short.rows).toHaveLength(73);
    expect(carryUncertainty({ ...falling(24), drag: false }, () => {}).rows).toHaveLength(145);
  });

  it('is one of the replies the page takes, with its time inside the span and nothing else', async () => {
    const ask = (reply: Partial<Carried>, hours = 24) => {
      vi.stubGlobal('Worker', WorkerStub);
      const promise = runOrbitTool(falling(hours), new AbortController().signal, () => {});
      WorkerStub.active.onmessage({ data: reply });
      return promise;
    };
    await expect(ask(day)).resolves.toBe(day);
    for (const wrong of [{ down: NaN }, { down: -1 }, { down: 24 * 3600 + 1 }, { down: null as unknown as number }, { period: 1 }, { quality: 'data' as const },
      { interval: 300 }, { rows: [{ t: 0, utc: '2026-12-23T00:00:00.000', linear: [1, 1, 1], rates: [1, 1, 1], curved: [1, 1, 1], inward: 0, size: 0 }] }]) {
      await expect(ask({ ...day, ...wrong }), JSON.stringify(wrong)).rejects.toThrow('Orbit worker failed');
    }
    vi.unstubAllGlobals();
  });

  it('says it in the three languages, with the drag, the hours and the span that can be had', () => {
    for (const w of Object.values(text)) {
      expect(w.down).toContain('{ratio}');
      expect(w.down).toContain('{h}');
      expect(w.shorter).toContain('{h}');
    }
  });
});

describe('OE-7 reply check (W7)', () => {
  const silent = () => { throw new Error('progress was called'); };
  const full = carryUncertainty(typed, () => {});
  const fromHistory = carryUncertainty(history(), () => {});
  const short = [0, 1, 2].map(earlier => carryUncertainty(history(earlier), silent));
  const copy = (reply: Carried, change: (reply: Carried) => void) => {
    const changed = structuredClone(reply);
    change(changed);
    return changed;
  };

  afterEach(() => { vi.unstubAllGlobals(); });
  function start(request: UncertaintyRequest, progress: (fraction: number) => void = () => {}) {
    vi.stubGlobal('Worker', WorkerStub);
    const ctrl = new AbortController();
    const promise = runOrbitTool(request, ctrl.signal, progress);
    return { ctrl, promise, worker: WorkerStub.active };
  }

  it('starts from replies of the kinds the job gives', () => {
    expect(full.rows).toHaveLength(73);
    expect(full.history).toBeNull();
    expect(fromHistory.rows).toHaveLength(73);
    expect(fromHistory.history?.used).toBe(14);
    expect(short.map(reply => [reply.rows.length, reply.history?.used, reply.interval, reply.period, reply.quality]))
      .toEqual([[0, 0, 300, 0, 'none'], [0, 1, 300, 0, 'none'], [0, 2, 300, 0, 'none']]);
    // With no earlier set nothing of the scatter is a number; with one, its sigmas are not.
    expect([...short[0].history!.sigmas, ...short[0].history!.mean, short[0].history!.size].every(Number.isNaN)).toBe(true);
    expect(short[1].history!.sigmas.every(Number.isNaN)).toBe(true);
    expect([...short[1].history!.mean, short[1].history!.size].every(Number.isFinite)).toBe(true);
  });

  it('delivers a full reply, a history\'s and the three short ones, and ends the worker once each', async () => {
    const cases: [UncertaintyRequest, Carried][] = [
      [typed, full], [history(), fromHistory], [history(0), short[0]], [history(1), short[1]], [history(2), short[2]],
    ];
    for (const [request, reply] of cases) {
      const { ctrl, worker, promise } = start(request);
      expect(worker.postMessage).toHaveBeenCalledWith(request);
      // What the worker posts is a structured clone: NaN crosses, and the check must take it where the text allows it.
      const posted = structuredClone(reply);
      worker.onmessage({ data: posted });
      await expect(promise).resolves.toBe(posted);
      ctrl.abort();
      expect(worker.terminate).toHaveBeenCalledOnce();
      expect(worker.onmessage).toBeNull();
    }
  });

  it('takes the progress messages as the other kinds\' are', async () => {
    const seen: number[] = [];
    const { worker, promise } = start(typed, fraction => seen.push(fraction));
    for (const progress of [0, .25, 1]) worker.onmessage({ data: { progress } });
    expect(seen).toEqual([0, .25, 1]);
    expect(worker.terminate).not.toHaveBeenCalled();
    worker.onmessage({ data: full });
    await expect(promise).resolves.toBe(full);
    for (const progress of [NaN, -.1, 1.1]) {
      const bad = start(typed);
      bad.worker.onmessage({ data: { progress } });
      await expect(bad.promise).rejects.toThrow('Orbit worker failed');
      expect(bad.worker.terminate).toHaveBeenCalledOnce();
    }
  });

  it('fails the job on a reply that is neither kind, and ends the worker once', async () => {
    const bad: [string, UncertaintyRequest, unknown][] = [
      ['a number of a row NaN', typed, copy(full, r => { r.rows[5].curved[1] = NaN; })],
      ['a rate of a row NaN', typed, copy(full, r => { r.rows[72].rates[2] = NaN; })],
      ['inward not finite', typed, copy(full, r => { r.rows[1].inward = Infinity; })],
      ['a row removed', typed, copy(full, r => { r.rows.splice(40, 1); })],
      ['the last row removed', typed, copy(full, r => { r.rows.pop(); })],
      ['t of a row moved', typed, copy(full, r => { r.rows[7].t += 1; })],
      ['utc not a date', typed, copy(full, r => { r.rows[3].utc = 'soon'; })],
      ['utc of another form', typed, copy(full, r => { r.rows[3].utc += 'Z'; })],
      ['interval wrong', typed, copy(full, r => { r.interval = 600; })],
      ['quality another word', typed, copy(full, r => { (r as { quality: string }).quality = 'good'; })],
      ['a sigma negative', typed, copy(full, r => { r.rows[9].linear[0] = -1; })],
      ['a size negative', typed, copy(full, r => { r.rows[9].size = -1e-9; })],
      ['two numbers in a row\'s sigmas', typed, copy(full, r => { r.rows[2].curved.pop(); })],
      ['period 0', typed, copy(full, r => { r.period = 0; })],
      ['period not finite', typed, copy(full, r => { r.period = Infinity; })],
      ['no history field', typed, copy(full, r => { delete (r as Partial<Carried>).history; })],
      ['no rows and no history', typed, copy(full, r => { r.rows = []; r.period = 0; r.quality = 'none'; })],
      ['another span\'s reply', { ...typed, hours: 24 }, full],
      ['history.used 1.5', history(), copy(fromHistory, r => { r.history!.used = 1.5; })],
      ['history.used negative', history(), copy(fromHistory, r => { r.history!.used = -1; })],
      ['a number of history.sigmas NaN', history(), copy(fromHistory, r => { r.history!.sigmas[1] = NaN; })],
      ['a number of history.mean NaN', history(), copy(fromHistory, r => { r.history!.mean[0] = NaN; })],
      ['history.size NaN', history(), copy(fromHistory, r => { r.history!.size = NaN; })],
      ['a reason missing from left', history(), copy(fromHistory, r => { delete (r.history!.left as Partial<Record<string, number>>).window; })],
      ['a count of left not whole', history(), copy(fromHistory, r => { r.history!.left.epoch = .5; })],
      ['rows removed from a history of 14', history(), copy(fromHistory, r => { r.rows = []; })],
      ['a full reply with two sets used', history(), copy(fromHistory, r => { r.history!.used = 2; })],
      ['short, interval wrong', history(2), copy(short[2], r => { r.interval = 600; })],
      ['short, history.days NaN', history(2), copy(short[2], r => { r.history!.days = NaN; })],
      ['short, history.days negative', history(2), copy(short[2], r => { r.history!.days = -1; })],
      ['short, a period', history(2), copy(short[2], r => { r.period = 5400; })],
      ['short, quality of a flight', history(2), copy(short[2], r => { r.quality = 'data'; })],
      ['short, two numbers in sigmas', history(1), copy(short[1], r => { r.history!.sigmas.pop(); })],
      ['short, a sigma that is no number', history(1), copy(short[1], r => { (r.history!.sigmas as unknown[])[0] = null; })],
      ['short, history.days infinite', history(2), copy(short[2], r => { r.history!.days = Infinity; })],
      ['short, one row', history(2), copy(short[2], r => { r.rows = [fromHistory.rows[0]]; })],
      ['a count of left.object not whole', history(), copy(fromHistory, r => { r.history!.left.object = .5; })],
      ['left.object missing', history(), copy(fromHistory, r => { delete (r.history!.left as Partial<Record<string, number>>).object; })],
      ['null', typed, null],
      ['another kind\'s reply', typed, { status: 'ok', rows: [] }],
    ];
    for (const [label, request, data] of bad) {
      const { worker, promise } = start(request);
      worker.onmessage({ data });
      await expect(promise, label).rejects.toThrow('Orbit worker failed');
      expect(worker.terminate, label).toHaveBeenCalledOnce();
    }
  });

  it('ignores a reply after Stop', async () => {
    const { ctrl, worker, promise } = start(typed);
    const queued = worker.onmessage;
    ctrl.abort();
    queued({ data: full });
    await expect(promise).rejects.toBe(ctrl.signal.reason);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('gives the job 180 s before it fails it, where the other kinds with progress get 60 s', async () => {
    vi.useFakeTimers();
    try {
      const { worker, promise } = start(typed);
      const failed = vi.fn();
      promise.catch(failed);
      await vi.advanceTimersByTimeAsync(179_999);
      expect(failed).not.toHaveBeenCalled();
      expect(worker.terminate).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(failed).toHaveBeenCalledOnce();
      expect(worker.terminate).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });
});
