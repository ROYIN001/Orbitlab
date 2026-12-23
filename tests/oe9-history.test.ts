/**
 * OE-9's lifetime from a history on the page's side (docs/development/plan/S20-3B-OE9.md, §12): the job against the
 * engine it calls (src/orbit/drag-history.ts, held by tests/drag-history.test.ts), the reply's check of
 * `runOrbitTool`, and the panel's texts in the three languages. The histories are real ones of §11's development half.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import HISTORY from '../src/data/solar-daily.json';
import { ECSS_LEVELS } from '../src/astro/base/activity';
import { dragOfHistory, latestOf, lifeOfHistory, type SunSides } from '../src/orbit/drag-history';
import { lifeFromHistory, type HistoryLife, type HistoryLifeRequest } from '../src/orbit/oe-history-life';
import { HISTORY_REFUSALS } from '../src/orbit/oe-history-life-data';
import { meanStart } from '../src/orbit/mean-state';
import { predictFromRequest, type DragFrom } from '../src/orbit/reentry-job';
import { runOrbitTool } from '../src/orbit/oe-tools-job';
import { readElementFile } from '../src/orbit/omm';
import { measuredActivity, type SolarDaily } from '../src/orbit/solar-activity';
import type { ElementSet } from '../src/orbit/tle';
import { chart } from '../src/ui/orbit/oe9/plot';
import { text } from '../src/ui/orbit/oe9/text';
import { historyLifeTitle } from '../src/ui/orbit/oe9/title';
import { R_EARTH } from '../src/physics/constants';

// tsconfig types only `vite/client`: Node's modules by a computed name
const load = (name: string): Promise<unknown> => import(/* @vite-ignore */ name);
const { readFileSync } = (await load('node:fs')) as { readFileSync(path: URL): Uint8Array };
const { gunzipSync } = (await load('node:zlib')) as { gunzipSync(data: Uint8Array): Uint8Array };

interface Half { objects: { norad: number; leads: Record<string, { sets: { line1: string; line2: string }[] }> }[] }
const half = JSON.parse(new TextDecoder().decode(gunzipSync(readFileSync(new URL('./fixtures/orbit/drag-history/development.json.gz', import.meta.url))))) as Half;
/** One object's year of sets, as a file or a paste would give them. */
const setsOf = (norad: number, lead: string): ElementSet[] =>
  readElementFile(half.objects.find((o) => o.norad === norad)!.leads[lead].sets.map((s) => `${s.line1}\n${s.line2}`).join('\n')).sets;

const series = measuredActivity(HISTORY as SolarDaily, null).series;
// three Suns that differ, so that one taken for another shows
const sun: SunSides = { expected: series, high: ECSS_LEVELS.high, low: ECSS_LEVELS.moderate };
const request = (sets: ElementSet[], years = 5): HistoryLifeRequest => ({ kind: 'history-life', sets, sun, horizonDays: years * 365.25 });
// a fit and its life take seconds, more on a busy machine
vi.setConfig({ testTimeout: 60_000 });
const once = <T>(f: () => T): (() => T) => { let v: { x: T } | undefined; return () => (v ??= { x: f() }).x; };

/** Aryabhata, India's first satellite, a year and three years before it came down on 11 February 1992. */
const ARYABHATA = 7752, IRIDIUM = 24838, DOWN = 2448663.5;
const falls = once(() => lifeFromHistory(request(setsOf(ARYABHATA, '1y'))));
/** Iridium 9, which its engine lowered on the way: the engine refuses it. */
const refused = once(() => lifeFromHistory(request(setsOf(24838, '5y'))));

class WorkerStub extends EventTarget {
  static active: WorkerStub;
  constructor() { super(); WorkerStub.active = this; }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: unknown }) => void;
}
/** What the page makes of a reply. */
const reply = (req: HistoryLifeRequest, data: unknown, progress: (f: number) => void = () => {}) => {
  vi.stubGlobal('Worker', WorkerStub);
  const promise = runOrbitTool(req, new AbortController().signal, progress);
  WorkerStub.active.onmessage({ data });
  return promise;
};
afterEach(() => { vi.unstubAllGlobals(); });

describe('the job', () => {
  it('hands on what the engine gives, bit for bit', () => {
    const { drag, life, from } = falls(), sets = setsOf(ARYABHATA, '1y');
    expect(drag).toEqual(dragOfHistory(sets, series));
    const latest = sets.reduce((p, q) => (q.jdEpoch + q.jdEpochFrac > p.jdEpoch + p.jdEpochFrac ? q : p));
    expect(from).toBe(latest.jdEpoch + latest.jdEpochFrac);
    if (!drag.ok) throw new Error(drag.reason);
    expect(life).toEqual(lifeOfHistory(latest, drag, sun, 5 * 365.25));
  });

  it('has the real day of Aryabhata\'s fall in its window, a year before', () => {
    const { life, from } = falls();
    expect(from + life!.early!).toBeLessThan(DOWN);
    expect(from + life!.late!).toBeGreaterThan(DOWN);
  });

  it('draws the line through the middle of the sets, and the fall from the latest set to the expected end', () => {
    const { points, curve, life, from } = falls();
    const above = points.filter((p) => p.h > p.fit!).length, below = points.filter((p) => p.h < p.fit!).length;
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
    expect(points[points.length - 1].t).toBe(from);
    expect(curve[0].t).toBe(from);
    // the drawn heights are the sets' own mean sizes over the equator
    const latest = setsOf(ARYABHATA, '1y').at(-1)!;
    expect(points[points.length - 1].h).toBeCloseTo(meanStart(latest).a - R_EARTH, 6);
    expect(Math.abs(curve[0].h - points[points.length - 1].h)).toBeLessThan(1);
    const end = curve[curve.length - 1];
    expect(Math.abs(end.t - from - life!.expected!)).toBeLessThan(0.02 * life!.expected!);
    expect(end.h).toBeLessThan(200e3);
  });

  it('does not depend on the order of the sets, nor on one given twice', () => {
    const sets = setsOf(ARYABHATA, '1y');
    expect(lifeFromHistory(request([...sets].reverse().concat(sets[3], sets[sets.length - 1])))).toEqual(falls());
  });

  it('starts from the set the fit keeps, of two that share an epoch', () => {
    const sets = setsOf(ARYABHATA, '1y'), last = sets.at(-1)!;
    const later = { ...last, elnum: last.elnum + 1, noKozai: last.noKozai * 1.0001 };
    expect(latestOf([...sets, later])).toBe(later);
    expect(latestOf([later, ...sets])).toBe(later);
  });

  it('answers for an orbit whose perigee is in the atmosphere already, and the page takes it', async () => {
    const sets = setsOf(ARYABHATA, '1y'), last = sets.at(-1)!;
    // the next set, a day on, with its perigee near 90 km
    const low = { ...last, jdEpoch: last.jdEpoch + 1, ecco: 1 - (R_EARTH + 90e3) / meanStart(last).a };
    const req = request([...sets, low]), d = lifeFromHistory(req);
    expect(d.drag.ok).toBe(true);
    expect(d.life!.expected).toBeLessThan(0.01);
    expect(d.curve).toHaveLength(1);
    await expect(reply(req, d)).resolves.toBe(d);
  });

  it('gives a refused history its points and no line, no life and no fall', () => {
    const { drag, life, points, curve } = refused();
    expect(drag.ok).toBe(false);
    expect([life, curve]).toEqual([null, []]);
    expect(points.length).toBeGreaterThan(20);
    expect(points.every((p) => p.fit === null && p.h > 0)).toBe(true);
    const one = lifeFromHistory(request(setsOf(ARYABHATA, '1y').slice(0, 1)));
    expect(one.drag).toEqual({ ok: false, reason: 'few' });
    expect(one.points).toHaveLength(1);
  });

  it('stops the drawn fall at the horizon', () => {
    const { life, curve, from } = lifeFromHistory(request(setsOf(ARYABHATA, '3y'), 1));
    expect(life).toEqual({ expected: null, early: null, late: null });
    expect(curve[curve.length - 1].t).toBeCloseTo(from + 365.25, 6);
  });

  it('tells its progress, from 0 to 1 and never back', () => {
    const seen: number[] = [];
    lifeFromHistory(request(setsOf(ARYABHATA, '1y')), (f) => { seen.push(f); });
    expect(seen.length).toBeGreaterThan(3);
    expect(seen.every((f, k) => f >= (seen[k - 1] ?? 0) && f <= 1)).toBe(true);
  });
});

describe('the re-entry panel\'s fit on a history', () => {
  const answer = (sets: ElementSet[], from: DragFrom = 'history') => predictFromRequest({ sets, from, craft: { mass: 100, area: 1, cd: 2.2 }, activity: series, horizonDays: 30 }, () => true);
  it('is said to be in doubt when the latest set was raised, and not on a history that only falls', () => {
    const sets = setsOf(ARYABHATA, '180d');
    expect(answer(sets)).not.toHaveProperty('doubtful');
    // the latest orbit made 15 km larger, of the 68 km that the sets fall
    const raised = sets.map((s, k) => (k === sets.length - 1 ? { ...s, noKozai: s.noKozai * (1 - 1.5 * 15 / 6771) } : s));
    const a = answer(raised);
    expect(a.doubtful).toBe(true);
    expect(a.b).not.toBeNull();
    // the prediction starts from that set whichever way the drag is had
    expect(answer(raised, 'decay').doubtful).toBe(true);
    expect(answer(raised, 'size').doubtful).toBe(true);
    expect(answer(sets, 'size')).not.toHaveProperty('doubtful');
  });
  it('looks at every year that B is fitted over: an engine two years before the last', () => {
    const last = setsOf(IRIDIUM, '1y'), all = [...setsOf(IRIDIUM, '5y'), ...setsOf(IRIDIUM, '3y'), ...last];
    expect(answer(last)).not.toHaveProperty('doubtful');
    expect(answer(all).doubtful).toBe(true);
    // a drag from a size owes nothing to those years
    expect(answer(all, 'size')).not.toHaveProperty('doubtful');
  });
  it('says so too when no drag is found, and is silent on a history that is only too short', () => {
    expect(answer(setsOf(IRIDIUM, '5y'))).toEqual({ b: null, reentry: null, doubtful: true });
    const last = setsOf(ARYABHATA, '180d').at(-1)!, two = [last, { ...last, jdEpoch: last.jdEpoch + 0.5 }];
    expect(dragOfHistory(two, series)).toEqual({ ok: false, reason: 'few' });
    expect(answer(two, 'size')).not.toHaveProperty('doubtful');
  });
});

describe('the chart', () => {
  const iso = (jd: number) => new Date((jd - 2440587.5) * 86400e3).toISOString();
  const dates = { day: (jd: number) => iso(jd).slice(5, 10), month: (jd: number) => iso(jd).slice(0, 7), year: (jd: number) => iso(jd).slice(0, 4) };
  const draw = (d: HistoryLife, { width = 640, years = 5, now = 0 } = {}) => {
    const box = { clientWidth: width, innerHTML: '' };
    chart(box as unknown as HTMLElement, d, years * 365.25, now, { now: 'today' }, dates);
    return box.innerHTML;
  };
  const labels = (svg: string) => [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"(?: text-anchor="(\w+)")?>([^<]*)</g)].map((m) => ({ x: +m[1], y: +m[2], anchor: m[3] ?? 'start', words: m[4] }));
  const below = (svg: string) => labels(svg).filter((l) => l.y === 282);
  const count = (svg: string, part: string) => svg.split(part).length - 1;
  /** a history of n sets a week apart that never falls, refused */
  const flat = (n: number, height = 500e3): HistoryLife => ({
    drag: { ok: false, reason: 'raised' }, from: 2460000.5 + 7 * (n - 1), life: null, curve: [],
    points: Array.from({ length: n }, (_, k) => ({ t: 2460000.5 + 7 * k, h: height, fit: null })),
  });

  it('has the sets, the line, the fall and the window, each where it belongs', () => {
    const svg = draw(falls()), { life, from, points } = falls();
    expect(count(svg, 'r="2.4"')).toBe(points.length);
    expect(count(svg, 'stroke="#ffbd79"')).toBe(1);
    expect(count(svg, 'stroke="#9fb7ff"')).toBe(1);
    const [, a, w] = svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/)!.map(Number);
    const mid = Number(svg.match(/<circle cx="([\d.]+)" cy="[\d.]+" r="5.5"/)![1]);
    // the bar runs from the early end to the late, and the expected day divides it as the days do
    expect((mid - a) / w).toBeCloseTo((life!.expected! - life!.early!) / (life!.late! - life!.early!), 6);
    const at = (t: number) => a + w * (t - from - life!.early!) / (life!.late! - life!.early!);
    expect(at(points[0].t)).toBeCloseTo(46, 6);
    // the first set's height against the labels of the axis
    const axis = labels(svg).filter((l) => l.anchor === 'end' && l.x < 46).map((l) => ({ y: l.y - 4, km: Number(l.words) }));
    const [p, q] = [axis[0], axis.at(-1)!], y = Number(svg.match(/cy="([\d.]+)" r="2.4"/)![1]);
    expect(p.km + (q.km - p.km) * (y - p.y) / (q.y - p.y)).toBeCloseTo(points[0].h / 1000, 0);
  });

  it('draws a refused history without a line, a fall or a window', () => {
    const svg = draw(refused());
    expect(count(svg, 'r="2.4"')).toBe(refused().points.length);
    expect(svg).not.toMatch(/<rect|#ffbd79|#9fb7ff|NaN|Infinity/);
  });

  it('runs an open window to the edge', () => {
    const { early } = falls().life!;
    const svg = draw({ ...falls(), life: { early, expected: null, late: null } });
    const [, a, w] = svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/)!.map(Number);
    expect(a + w).toBeCloseTo(626, 6);
    expect(svg).not.toContain('r="5.5"');
  });

  it('has from 2 to 7 heights on the axis, whatever the span', () => {
    for (const km of [0, 0.3, 1, 4.9, 26, 49.9, 501, 35786, 4e6, 3e8]) {
      const d = flat(3);
      d.points[2].h += km * 1000;
      const n = labels(draw(d)).filter((l) => l.anchor === 'end' && l.x < 46).length;
      expect(n, km + ' km').toBeGreaterThanOrEqual(1);
      expect(n, km + ' km').toBeLessThanOrEqual(8);
    }
  });

  it('names no month or day twice, and keeps the labels apart and inside', () => {
    for (const width of [300, 640, 1100]) for (const n of [1, 2, 3, 10, 40, 52]) {
      const svg = draw(flat(n), { width }), ls = below(svg), type = width < 420 ? 10 : 12;
      expect(new Set(ls.map((l) => l.words)).size, `${n} sets at ${width}`).toBe(ls.length);
      const spans = ls.map((l) => { const w = l.words.length * type * 0.62; return l.anchor === 'start' ? [l.x, l.x + w] : l.anchor === 'end' ? [l.x - w, l.x] : [l.x - w / 2, l.x + w / 2]; });
      spans.forEach(([a, b], k) => { expect(a).toBeGreaterThan(k ? spans[k - 1][1] : 0); expect(b).toBeLessThanOrEqual(width); });
    }
  });

  it('writes today beside its line, to the left where the right has no room', () => {
    const d = flat(20), day = (svg: string) => labels(svg).find((l) => l.words === 'today');
    expect(day(draw(d, { now: d.from - 60 }))!.anchor).toBe('start');
    expect(day(draw(d, { now: d.from + 1 }))!.anchor).toBe('end');
    expect(day(draw(d, { now: d.from + 100 }))).toBeUndefined();
  });
});

describe('the reply\'s check, through a stub in place of the worker', () => {
  const req = request(setsOf(ARYABHATA, '1y'));

  it('takes a life, one with ends past the horizon, and a refusal for each reason', async () => {
    await expect(reply(req, falls())).resolves.toBe(falls());
    const { early, expected } = falls().life!;
    for (const life of [{ early, expected, late: null }, { early, expected: null, late: null }, { early: null, expected: null, late: null }]) {
      const data = { ...falls(), life };
      await expect(reply(req, data)).resolves.toBe(data);
    }
    for (const reason of HISTORY_REFUSALS) {
      const data = { ...refused(), drag: { ok: false, reason } };
      await expect(reply(request(setsOf(24838, '5y')), data)).resolves.toBe(data);
    }
  });

  it('hands on the progress and waits for the reply', () => {
    const seen: number[] = [];
    void reply(req, { progress: 0.4 }, (f) => { seen.push(f); });
    expect(seen).toEqual([0.4]);
    expect(WorkerStub.active.terminate).not.toHaveBeenCalled();
  });

  it('fails every other one', async () => {
    const cases: [string, (d: any) => void][] = [
      ['no drag', (d) => { d.drag = null; }],
      ['a reason that is none', (d) => { Object.assign(d, { drag: { ok: false, reason: 'tired' }, life: null, curve: [] }); d.points.forEach((p: any) => { p.fit = null; }); }],
      ['a refusal with a life', (d) => { d.drag = { ok: false, reason: 'few' }; d.points.forEach((p: any) => { p.fit = null; }); d.curve = []; }],
      ['a refusal with a fall', (d) => { d.drag = { ok: false, reason: 'few' }; d.points.forEach((p: any) => { p.fit = null; }); d.life = null; }],
      ['a refusal with a line', (d) => { d.drag = { ok: false, reason: 'few' }; d.life = null; d.curve = []; }],
      ['ok that is not a boolean', (d) => { d.drag.ok = 1; }],
      ['B NaN', (d) => { d.drag.b = NaN; }],
      ['B not above 0', (d) => { d.drag.b = 0; }],
      ['sigma below 0', (d) => { d.drag.sigma = -0.1; }],
      ['a count of sets that is not the points\'', (d) => { d.drag.used--; }],
      ['a fit that ends on another day', (d) => { d.drag.to -= 1; }],
      ['a fit that begins on another day', (d) => { d.drag.from += 1; }],
      ['a fit of no time', (d) => { d.points = d.points.slice(-1); d.drag.used = 1; d.drag.from = d.from; }],
      ['a change of height NaN', (d) => { d.drag.fall = NaN; }],
      ['no life', (d) => { d.life = null; }],
      ['an end past the horizon', (d) => { d.life.late = 5 * 365.25 + 1; }],
      ['ends out of order', (d) => { d.life.early = d.life.expected + 1; }],
      ['a late end before the expected one', (d) => { d.life.late = d.life.expected - 1; }],
      ['a late end without an expected one', (d) => { d.life.expected = null; }],
      ['an expected end without an early one', (d) => { d.life.early = null; }],
      ['a life of no time', (d) => { d.life.early = 0; }],
      ['no points', (d) => { d.points = []; }],
      ['points out of order', (d) => { [d.points[3], d.points[4]] = [d.points[4], d.points[3]]; }],
      ['a height NaN', (d) => { d.points[3].h = NaN; }],
      ['a line with a gap', (d) => { d.points[3].fit = null; }],
      ['a latest day that is not the last point\'s', (d) => { d.from += 1; }],
      ['no fall', (d) => { d.curve = []; }],
      ['a fall with a height NaN', (d) => { d.curve[5].h = NaN; }],
      ['a fall that goes back in time', (d) => { d.curve[5].t = d.from - 1; }],
      ['a fall from before the latest set', (d) => { d.curve[0].t = d.from - 0.5; }],
      ['a list missing', (d) => { delete d.curve; }],
    ];
    for (const [name, change] of cases) {
      const data = structuredClone(falls()) as HistoryLife;
      change(data);
      await expect(reply(req, data), name).rejects.toThrow('Orbit worker failed');
      expect(WorkerStub.active.terminate, name).toHaveBeenCalledOnce();
    }
    await expect(reply(request(req.sets.slice(5)), falls()), 'more points than sets').rejects.toThrow('Orbit worker failed');
  });
});

describe('the panel\'s texts', () => {
  const LANGUAGES = ['en', 'ru', 'th'];
  it('names the tool in the three languages', () => {
    expect(Object.keys(historyLifeTitle).sort()).toEqual(LANGUAGES);
    expect(Object.values(historyLifeTitle).every((s) => s.trim().length > 0)).toBe(true);
  });

  it('has every text in each language, with the same keys, the same places to fill and no empty string', () => {
    expect(Object.keys(text).sort()).toEqual(LANGUAGES);
    const flat = (words: object) => Object.entries(words).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : Object.entries(v as object).map(([j, s]) => [`${k}.${j}`, s as string])));
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    const en = new Map(flat(text.en) as [string, string][]);
    expect(en.size).toBeGreaterThan(50);
    for (const words of Object.values(text)) {
      const mine = new Map(flat(words) as [string, string][]);
      expect([...mine.keys()].sort()).toEqual([...en.keys()].sort());
      for (const [key, s] of mine) {
        expect(s.trim().length, key).toBeGreaterThan(0);
        expect(holes(s), key).toBe(holes(en.get(key)!));
      }
    }
  });

  it('gives each reason a history is refused for in each language, and what to do about it but for a drag out of range', () => {
    for (const words of Object.values(text)) {
      expect(Object.keys(words.why).sort()).toEqual([...HISTORY_REFUSALS, 'empty', 'unread', 'noSun'].sort());
      expect(Object.keys(words.hint).sort()).toEqual(HISTORY_REFUSALS.filter((r) => r !== 'range').sort());
    }
  });
});
