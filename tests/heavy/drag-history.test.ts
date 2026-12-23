/**
 * OE-9 lifetime half, step A: an object's drag from its own element sets (docs/development/plan/S20-3B-OE9.md,
 * section 11), rows H5 to H9 of its acceptance set (and H10's times), written by the reference author from the text
 * alone. The bounds are the text's, fixed before the held-out half is opened; none is to be loosened, and one that
 * is missed is reported to the owner as missed.
 *
 * The half is a file name: `development` (tests/fixtures/orbit/drag-history/development.json.gz, the 40 objects
 * anyone may look at) unless DRAG_HALF names another, `held-out` once it is opened (held-out.json.gz). Each is the
 * file as drawn, gzipped to stay under the repository's 1 MB; the sha256 of what it unzips to is checked against the
 * one recorded when the halves were drawn (2026-12-22), so the held-out half is the file that was drawn.
 *
 * For each object and each of its leads (5 years where it has one, 3 years, 1 year, 180 days before the re-entry):
 * the sets of the lead (the 365 days up to it, thinned to one a 10-day mark), the latest of them, and the time left,
 * GCAT's re-entry less the latest set's epoch. B is fitted to the sets (`dragOfHistory`, the Sun as measured) and,
 * for H6, to the latest set's decay rate alone (`ballisticFromDecayRate`). The horizon is six times the time left,
 * 10,000 days at most.
 *
 * - H5: the Sun as measured, the propagator's re-entry from the latest set with the fitted B (the run of
 *   `lifeOfHistory`: mean elements, J2 and drag, carried to 1.28 of the horizon) inside 20 % of the time left, for
 *   80 % of the objects at 5 and 3 years and 85 % at 1 year and 180 days.
 * - H6: H5's count against the same with the decay rate's B: at least five more at 5, 3 and 1 year.
 * - H7: the median of ln(predicted / true), the Sun as measured, within ±0.10 at each time. A refused object, a miss,
 *   is put at either end in turn and the bound must hold both ways; a re-entry past the run is +∞.
 * - H8: the true day inside `lifeOfHistory`'s window, with each of the two stand-in forecasts (forecast.ts): 85 % of
 *   all, 75 % at each time; a late end past the horizon (null) holds the day if the early end is before it. late /
 *   early reported.
 * - H9: the refused, reported by name and reason; each counts as a miss in H5 to H8 but for two objects at most that
 *   are shown to have had an engine (ENGINE_SHOWN, filled by a reviewer with the evidence, empty here).
 * - H10, reported and held: a fit under 1 s, a life under 10 s.
 * - H11, whatever the half: real satellites that held their orbit by an engine, a year of sets each
 *   (tests/fixtures/orbit/drag-history/engines.json.gz, made by make_engines.py from a rule fixed before any of their
 *   sets was fetched): each history, thinned as the halves are and with every set, refused. One that is answered
 *   fails with its B, the B of its sets' decay rates (their median), B_r·M_last and its life in the message, to be
 *   settled before the held-out half is opened.
 *
 * The figures go to DRAG_REPORT (default: drag-history-<half>.json in the system's temporary folder), H11's to
 * DRAG_ENGINES_REPORT (default: drag-history-engines.json there).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import HISTORY from '../../src/data/solar-daily.json';
import { dragOfHistory, lifeOfHistory, sumOfHistory, type DragOfHistory, type LifeOfHistory } from '../../src/orbit/drag-history';
import { measuredActivity, type SolarDaily } from '../../src/orbit/solar-series';
import { propagate, type Activity } from '../../src/astro/propagate';
import { jd2 } from '../../src/astro/base/time';
import { ballisticFromDecayRate, craftOfB } from '../../src/orbit/ballistic';
import { tableEop } from '../../src/orbit/eop-table';
import { meanStart } from '../../src/orbit/mean-state';
import { parseTle, type ElementSet } from '../../src/orbit/tle';
import { forecastSides, type ForecastKind } from '../fixtures/orbit/drag-history/forecast';

// the project has no node types (tsconfig: vite/client only): node's modules are loaded through a non-literal dynamic
// import and typed by the little that is used, as tests/repo-hygiene.test.ts does
interface NodeBits {
  readFileSync(path: string): Uint8Array;
  writeFileSync(path: string, data: string): void;
  gunzipSync(data: Uint8Array): Uint8Array;
  sha256(data: Uint8Array): string;
  tmpdir(): string;
  env: Record<string, string | undefined>;
}
const load = (id: string): Promise<unknown> => import(/* @vite-ignore */ id);
const node: NodeBits = await (async () => {
  const fs = (await load('node:fs')) as { readFileSync(p: string): Uint8Array; writeFileSync(p: string, d: string): void };
  const zlib = (await load('node:zlib')) as { gunzipSync(d: Uint8Array): Uint8Array };
  const crypto = (await load('node:crypto')) as { createHash(a: string): { update(d: Uint8Array): { digest(e: 'hex'): string } } };
  const os = (await load('node:os')) as { tmpdir(): string };
  const proc = (await load('node:process')) as { env: Record<string, string | undefined> };
  return {
    readFileSync: fs.readFileSync, writeFileSync: fs.writeFileSync, gunzipSync: zlib.gunzipSync,
    sha256: (d) => crypto.createHash('sha256').update(d).digest('hex'), tmpdir: os.tmpdir, env: proc.env,
  };
})();

const HALF = node.env.DRAG_HALF ?? 'development';
const SHA256: Record<string, string> = {
  development: 'a7716f412302c01472ae17ddf26d9ac5b889944a4b5f7f2f5edc81c8db83c35a',
  'held-out': 'd9d10648c5b77be23fc1438a4c97b4a1922fbbfd9c1c5f911204d58a96cca58e',
};
const FILE = new URL(`../fixtures/orbit/drag-history/${HALF}.json.gz`, import.meta.url);
const REPORT = node.env.DRAG_REPORT ?? `${node.tmpdir()}/drag-history-${HALF}.json`;
const ENGINES = new URL('../fixtures/orbit/drag-history/engines.json.gz', import.meta.url);
const ENGINES_SHA256 = 'c99dc6c01abf432f4104a2d7ff970b79310d59bab7790f619caa8a546d821fb6';
const ENGINES_REPORT = node.env.DRAG_ENGINES_REPORT ?? `${node.tmpdir()}/drag-history-engines.json`;
/** catalogue numbers shown to have had an engine (H9): at most two, each with its evidence named beside it */
const ENGINE_SHOWN: number[] = [];

const LEADS = ['5y', '3y', '1y', '180d'] as const;
type Lead = (typeof LEADS)[number];
const H5_BOUND: Record<Lead, number> = { '5y': 0.8, '3y': 0.8, '1y': 0.85, '180d': 0.85 };
const KINDS: ForecastKind[] = ['mean', 'fading'];
const HOUR = 3_600_000;

interface BundledSet { epoch: string; line1: string; line2: string; line3: string }
interface HalfObject { k: number; norad: number; name: string; type: string; ddate: string; reentry: string; leads: Partial<Record<Lead, { lead: string; sets: BundledSet[] }>> }

const measured = measuredActivity(HISTORY as SolarDaily, null).series;
const jdOf = (iso: string): number => Date.parse(iso) / 86400000 + 2440587.5;
const epochOf = (el: ElementSet): number => el.jdEpoch + el.jdEpochFrac;
const read = (s: BundledSet): ElementSet => {
  const r = parseTle(s.line1, s.line2);
  if (!r.elements) throw new Error(`unreadable ${s.line1}`);
  return r.elements;
};

/** The propagator's re-entry from the latest set with B, days, as `lifeOfHistory` runs it; null past the run. */
function reentryDays(latest: ElementSet, b: number, activity: Activity, horizonDays: number): number | null {
  const s = meanStart(latest);
  const res = propagate(s.r, s.v, jd2(s.jd), {
    method: 'mean', state: 'mean', duration: Math.max(60, 1.28 * horizonDays * 86400), samples: 4,
    forces: { j2: true, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity },
    spacecraft: { ...craftOfB(b), cr: 1 }, eop: tableEop,
  });
  return res.lifetime === null ? null : res.lifetime / 86400;
}

interface Row {
  norad: number; name: string; lead: Lead; left: number; horizon: number; sets: number;
  fit: DragOfHistory; fitSeconds: number;
  predicted: number | null; decayB: number | null; decayPredicted: number | null;
  windows: Partial<Record<ForecastKind, LifeOfHistory | null>>; lifeSeconds: number[];
}

const rows: Row[] = [];
let objects: HalfObject[] = [];

const inside20 = (t: number | null, left: number): boolean => t !== null && Math.abs(t / left - 1) <= 0.2;
const exempt = (r: Row): boolean => ENGINE_SHOWN.includes(r.norad);
const holds = (w: LifeOfHistory | null | undefined, left: number): boolean =>
  !!w && w.early !== null && w.early <= left && (w.late === null || left <= w.late);
const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
};

describe(`drag from the history, the ${HALF} half (S20-3B-OE9 section 11, H5 to H10)`, () => {
  beforeAll(() => {
    const bytes = node.gunzipSync(node.readFileSync(FILE.pathname));
    const sha = node.sha256(bytes);
    if (sha !== SHA256[HALF]) throw new Error(`${HALF}.json.gz is not the half as drawn: sha256 ${sha}`);
    objects = JSON.parse(new TextDecoder().decode(bytes)).objects as HalfObject[];
    for (const o of objects) {
      for (const lead of LEADS) {
        const L = o.leads[lead];
        if (!L) continue;
        const sets = L.sets.map(read);
        const latest = sets.reduce((p, q) => (epochOf(q) > epochOf(p) ? q : p));
        const left = jdOf(o.reentry) - epochOf(latest);
        const horizon = Math.min(10_000, 6 * left);
        let t0 = performance.now();
        const fit = dragOfHistory(sets, measured);
        const fitSeconds = (performance.now() - t0) / 1000;
        const decayB = ballisticFromDecayRate(latest, measured);
        const row: Row = {
          norad: o.norad, name: o.name, lead, left, horizon, sets: sets.length, fit, fitSeconds,
          predicted: fit.ok ? reentryDays(latest, fit.b, measured, horizon) : null,
          decayB, decayPredicted: decayB === null ? null : reentryDays(latest, decayB, measured, horizon),
          windows: {}, lifeSeconds: [],
        };
        if (fit.ok) {
          for (const kind of KINDS) {
            t0 = performance.now();
            row.windows[kind] = lifeOfHistory(latest, fit, forecastSides(HISTORY as SolarDaily, epochOf(latest), kind, 1.28 * horizon), horizon);
            row.lifeSeconds.push((performance.now() - t0) / 1000);
          }
        }
        rows.push(row);
      }
    }
    node.writeFileSync(REPORT, JSON.stringify({ half: HALF, sha256: sha, engineShown: ENGINE_SHOWN, rows }, null, 1) + '\n');
  }, 3 * HOUR);

  it('reads every object of the half, each with the 3-year, 1-year and 180-day leads', () => {
    expect(objects).toHaveLength(40);
    for (const o of objects) for (const lead of ['3y', '1y', '180d'] as const) expect(o.leads[lead], `${o.norad} ${lead}`).toBeDefined();
  });

  for (const lead of LEADS) {
    it(`H5 at ${lead}: the Sun as measured, inside 20 % of the time left for ${H5_BOUND[lead] * 100} %`, () => {
      const at = rows.filter((r) => r.lead === lead && !exempt(r));
      const n = at.filter((r) => inside20(r.predicted, r.left)).length;
      expect(n / at.length, `${n} of ${at.length}`).toBeGreaterThanOrEqual(H5_BOUND[lead]);
    });
  }

  for (const lead of ['5y', '3y', '1y'] as const) {
    it(`H6 at ${lead}: at least five more than with one set's decay rate`, () => {
      const at = rows.filter((r) => r.lead === lead && !exempt(r));
      const n = at.filter((r) => inside20(r.predicted, r.left)).length;
      const m = at.filter((r) => inside20(r.decayPredicted, r.left)).length;
      expect(n - m, `${n} against ${m} of ${at.length}`).toBeGreaterThanOrEqual(5);
    });
  }

  for (const lead of LEADS) {
    it(`H7 at ${lead}: the median of ln(predicted / true) within ±0.10, a refused object at either end`, () => {
      const at = rows.filter((r) => r.lead === lead && !exempt(r));
      for (const miss of [-Infinity, Infinity]) {
        const x = at.map((r) => (!r.fit.ok ? miss : r.predicted === null ? Infinity : Math.log(r.predicted / r.left)));
        const m = median(x);
        expect(Math.abs(m), `${m} with the refused at ${miss}`).toBeLessThanOrEqual(0.1);
      }
    });
  }

  for (const kind of KINDS) {
    it(`H8, ${kind === 'mean' ? 'mean cycle' : 'with fading'}: the true day inside the window for 85 % of all and 75 % at each time`, () => {
      const all = rows.filter((r) => !exempt(r));
      const n = all.filter((r) => holds(r.windows[kind], r.left)).length;
      expect(n / all.length, `${n} of ${all.length}`).toBeGreaterThanOrEqual(0.85);
      for (const lead of LEADS) {
        const at = all.filter((r) => r.lead === lead);
        const m = at.filter((r) => holds(r.windows[kind], r.left)).length;
        expect(m / at.length, `${lead}: ${m} of ${at.length}`).toBeGreaterThanOrEqual(0.75);
      }
      // late / early where both are there, reported
      const ratios = all.map((r) => r.windows[kind]).filter((w) => w && w.early !== null && w.late !== null).map((w) => w!.late! / w!.early!);
      expect(ratios.length).toBeGreaterThan(0);
      expect(Math.min(...ratios)).toBeGreaterThan(1);
    });
  }

  it('H9: the refused, by name and reason; at most two exempted, each refused', () => {
    const refused = rows.filter((r) => !r.fit.ok).map((r) => `${r.norad} ${r.name} ${r.lead}: ${r.fit.ok ? '' : r.fit.reason}`);
    expect(ENGINE_SHOWN.length).toBeLessThanOrEqual(2);
    for (const n of ENGINE_SHOWN) expect(rows.some((r) => r.norad === n && !r.fit.ok), `${n} is not refused`).toBe(true);
    // the list is in the report; here it stands in the message of a check that always holds
    expect(refused.length, refused.join('; ')).toBeGreaterThanOrEqual(0);
  });

  it('H10: a fit under 1 s, a life under 10 s', () => {
    const fit = Math.max(...rows.map((r) => r.fitSeconds));
    const life = Math.max(...rows.flatMap((r) => r.lifeSeconds));
    expect(fit).toBeLessThan(1);
    expect(life).toBeLessThan(10);
  });
});

interface EngineHistory { norad: number; name: string; kind: string; year: number; lead: string; thinned: BundledSet[]; all: BundledSet[] }
interface EngineRow {
  norad: number; name: string; kind: string; year: number; sets: 'thinned' | 'all'; given: number; fall: number;
  fit: DragOfHistory; rateB: number | null; rated: number; rateFall: number | null;
  window: LifeOfHistory | null; measuredLife: number | null;
}

describe('H11: real satellites that held their orbit by an engine, a year of sets each (S20-3B-OE9 section 11)', () => {
  const engineRows: EngineRow[] = [];
  let histories: EngineHistory[] = [];
  beforeAll(() => {
    const bytes = node.gunzipSync(node.readFileSync(ENGINES.pathname));
    const sha = node.sha256(bytes);
    if (sha !== ENGINES_SHA256) throw new Error(`engines.json.gz is not the file as made: sha256 ${sha}`);
    histories = JSON.parse(new TextDecoder().decode(bytes)).histories as EngineHistory[];
    for (const h of histories) {
      for (const which of ['thinned', 'all'] as const) {
        const sets = h[which].map(read);
        const fit = dragOfHistory(sets, measured);
        const sum = sumOfHistory(sets, measured);
        const a = sum.points.map((p) => p.a);
        const own = sets.map((el) => ballisticFromDecayRate(el, measured)).filter((x): x is number => x !== null);
        const rateB = own.length ? median(own) : null;
        const row: EngineRow = {
          norad: h.norad, name: h.name, kind: h.kind, year: h.year, sets: which, given: sets.length, fall: a[0] - a[a.length - 1],
          fit, rateB, rated: own.length, rateFall: rateB === null ? null : rateB * sum.m[sum.m.length - 1], window: null, measuredLife: null,
        };
        if (fit.ok) {
          const latest = sets.reduce((p, q) => (epochOf(q) > epochOf(p) ? q : p));
          row.window = lifeOfHistory(latest, fit, forecastSides(HISTORY as SolarDaily, epochOf(latest), 'mean', 1.28 * 10_000), 10_000);
          row.measuredLife = reentryDays(latest, fit.b, measured, 10_000);
        }
        engineRows.push(row);
      }
    }
    node.writeFileSync(ENGINES_REPORT, JSON.stringify({ sha256: sha, rows: engineRows }, null, 1) + '\n');
  }, HOUR);

  it('reads the twelve years of the rule: ISS 2000 to 2003, Mir 1995 and 1998, five imagers, Iridium 8', () => {
    expect(histories.map((h) => `${h.norad} ${h.year}`)).toEqual([
      '25544 2000', '25544 2001', '25544 2002', '25544 2003', '16609 1995', '16609 1998',
      '14780 1995', '20436 1995', '23560 2000', '25682 2001', '25994 2001', '24792 2001',
    ]);
    for (const h of histories) {
      expect(h.thinned.length, `${h.name} ${h.year}`).toBeGreaterThanOrEqual(12);
      expect(h.all.length, `${h.name} ${h.year}`).toBeGreaterThanOrEqual(h.thinned.length);
    }
  });

  for (const which of ['thinned', 'all'] as const) {
    it(`each year refused, its sets ${which === 'thinned' ? 'thinned to one a 10-day mark' : 'as they are'}`, () => {
      const answered = engineRows.filter((r) => r.sets === which && r.fit.ok).map((r) => {
        const b = r.fit.ok ? r.fit.b : NaN;
        const w = r.window;
        return `${r.norad} ${r.name} ${r.year}: B ${b.toPrecision(3)}, B of the rates ${r.rateB?.toPrecision(3)} (${r.rated} of ${r.given} sets), ` +
          `B_r M_last ${r.rateFall === null ? '-' : (r.rateFall / 1e3).toFixed(1)} km, life ${w?.expected?.toFixed(0)} d (${w?.early?.toFixed(0)} to ${w?.late?.toFixed(0)}), ` +
          `with the Sun as measured ${r.measuredLife?.toFixed(0)} d`;
      });
      expect(answered, answered.join('; ')).toEqual([]);
    });
  }
});
