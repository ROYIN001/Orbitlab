/**
 * No check of the satellite page says that a number is under itself.
 *
 * A row that the requirements page lists as passing opened on the bench with
 * "the downlink closes with only 3.0 dB of margin, under the usual 3.0 dB":
 * the transmitter is sized for exactly 3 dB, and the bench works the margin
 * out again as 2.999999999999986. After a change of height the battery said
 * the same of itself: "30.0 % of the battery, more than the 30.0 % allowed".
 *
 * The rule: a check compares what it prints. The margin and its floor are
 * printed with one decimal, so 2.96 dB is 3.0 dB and is not under it, and
 * 2.94 dB is 2.9 dB and is. The depth of discharge and the depth allowed are
 * printed in per cent with one decimal. The same holds everywhere the page
 * shows the check: the sentences, and the radio diagram's caption and beam.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLang } from '../src/i18n';
import { LINK_MARGIN_THRESHOLD } from '../src/orbit/link';
import { julianDate } from '../src/physics/orbital';
import { linkDiagram } from '../src/design/satellite-diagrams';
import { DEFAULT_FORM, benchDesign, missionRequirements, templateDesign, tradeOptionsFor } from '../src/design/requirements-page';
import { tradeRow } from '../src/design/requirement-trades';
import { designFigures, satelliteChecks, withValue, type SatText, type SatelliteFigures } from '../src/design/satellite-model';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { sayFig, saySat } from '../src/ui/build/satellite-text';

const JD0 = julianDate(new Date(Date.UTC(2026, 11, 31)));
const FLOOR = LINK_MARGIN_THRESHOLD;

beforeAll(() => vi.stubGlobal('document', { documentElement: { lang: 'en' } }));
afterEach(() => setLang('en'));
afterAll(() => vi.unstubAllGlobals());

const link = (says: readonly SatText[]): string[] => says.filter((s) => s.key.startsWith('build.sat.warn.link')).map((s) => s.key);
const battery = (says: readonly SatText[]): string[] => says.filter((s) => s.key.startsWith('build.sat.warn.battery')).map((s) => s.key);
const withMargin = (f: SatelliteFigures, dB: number): SatelliteFigures => ({ ...f, link: { ...f.link, margin: { ...f.link.margin, value: dB } } });
/** The depth of discharge on its own: the capacity needed follows it, as it does in the model (the energy drawn over the depth allowed). */
const withDepth = (d: SatelliteDesign, f: SatelliteFigures, depth: number): SatelliteFigures => ({
  ...f,
  power: { ...f.power, depth: { ...f.power.depth, value: depth }, batteryNeeded: { ...f.power.batteryNeeded, value: (f.power.battery.value * depth) / d.power.dod } },
});

/** What a figure reads on screen, as a number (English: a point for the decimals, a comma for the thousands). */
const read = (text: string): number => Number.parseFloat(text.replace(/−/g, '-').replace(/,/g, ''));
const shownDb = (dB: number): number => read(sayFig({ value: dB, unit: 'dB' }));
const shownShare = (v: number): number => read(sayFig({ value: v, unit: 'fraction' }));

/** The values that a sentence sets against each other: the first may not read as the second. */
const PAIRS: Readonly<Record<string, readonly [string, string]>> = {
  'build.sat.warn.linkThin': ['margin', 'floor'],
  'build.sat.warn.linkNone': ['margin', 'floor'],
  'build.sat.warn.batteryDeep': ['depth', 'dod'],
  'build.sat.warn.batteryDeepUp': ['depth', 'dod'],
  'build.sat.warn.battery': ['need', 'have'],
  'build.sat.warn.batteryUp': ['need', 'have'],
};
/** Every sentence among these whose two numbers read the same, in the three languages. */
function equalNumbers(says: readonly SatText[], what: string): string[] {
  const out: string[] = [];
  for (const lang of ['en', 'ru', 'th'] as const) {
    setLang(lang);
    for (const s of says) {
      const pair = PAIRS[s.key];
      if (!pair) continue;
      const [a, b] = pair.map((k) => sayFig(s.values[k] as never));
      if (a === b) out.push(`${what}: ${saySat(s)}`);
    }
  }
  setLang('en');
  return out;
}

/** From `from` to `to` in small steps that never land on the half where a rounding could go either way. */
const steps = (from: number, to: number, step: number): number[] => {
  const n = Math.round((to - from) / step);
  return Array.from({ length: n + 1 }, (_, k) => from + (k + 0.37) * step);
};

describe('the margin of the downlink', () => {
  const d = templateDesign('sentinel2'), f = designFigures(d, JD0);
  const noise = [FLOOR - 1.4e-14, FLOOR, FLOOR + 1.4e-14, FLOOR - 1e-9, FLOOR + 1e-9];

  it('is under the floor when it reads under it, and only then', () => {
    const wrong: string[] = [];
    for (const dB of [...steps(2.8, 3.2, 0.004), ...noise, 0.4, 1, 2, 5, 12]) {
      const says = satelliteChecks(d, withMargin(f, dB));
      const under = shownDb(dB) < shownDb(FLOOR);
      if ((link(says).length === 1) !== under) wrong.push(`${dB} dB reads ${sayFig({ value: dB, unit: 'dB' })}, and the page says ${link(says).join() || 'nothing'}`);
      wrong.push(...equalNumbers(says, `${dB} dB`));
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('still falls short when it does: 2.9 dB is thin, and below nothing the link does not close', () => {
    expect(link(satelliteChecks(d, withMargin(f, 2.9)))).toEqual(['build.sat.warn.linkThin']);
    expect(link(satelliteChecks(d, withMargin(f, 0.2)))).toEqual(['build.sat.warn.linkThin']);
    for (const dB of [-0.2, -3, -20]) {
      const says = satelliteChecks(d, withMargin(f, dB)).filter((s) => s.key === 'build.sat.warn.linkNone');
      expect(says.map((s) => s.level), `${dB} dB`).toEqual(['fail']);
    }
  });

  it('is judged the same by the sentence and by the radio diagram', () => {
    const apart: string[] = [];
    for (const dB of [...steps(2.8, 3.2, 0.004), ...noise, -1, 0.5, 8]) {
      const g = withMargin(f, dB);
      if (linkDiagram(g, FLOOR).closes === (link(satelliteChecks(d, g)).length > 0)) apart.push(`${dB} dB: the diagram ${linkDiagram(g, FLOOR).closes ? 'closes' : 'falls short'}`);
      if (linkDiagram(g, FLOOR).closes !== shownDb(dB) >= FLOOR) apart.push(`${dB} dB: the diagram ${linkDiagram(g, FLOOR).closes ? 'closes' : 'falls short'} at ${shownDb(dB)}`);
    }
    expect(apart.slice(0, 5)).toEqual([]);
  });

  it('is judged so on a design of its own too: the rate raised until the margin reads 3.0, then 2.9', () => {
    // 10·log10 of the rate comes off the margin: the rate that leaves exactly the floor is the one the page offers
    const max = f.link.maxRate.value;
    const at = (rate: number): { says: SatText[]; margin: number } => {
      const g = withValue(d, 'comms.dataRate', rate), fig = designFigures(g, JD0);
      return { says: satelliteChecks(g, fig), margin: fig.link.margin.value };
    };
    const offered = at(max);
    expect(offered.margin).toBeCloseTo(FLOOR, 9);
    expect(link(offered.says), 'the rate that the page itself offers').toEqual([]);
    expect(link(at(max * 10 ** 0.004).says), '2.96 dB reads 3.0').toEqual([]);
    expect(link(at(max * 10 ** 0.007).says), '2.93 dB reads 2.9').toEqual(['build.sat.warn.linkThin']);
  });
});

describe('the depth to which the battery is used', () => {
  /** Sentinel-2 at 30 %, Thaicom 8 at 80 %, NAPA-2 with its cells on the top face, and one depth that is no round per cent. */
  const cases: readonly (readonly [string, number | null])[] = [['sentinel2', null], ['thaicom8', null], ['rtaf-napa2', null], ['sentinel2', 0.3333]];
  const of = (id: string, dod: number | null): SatelliteDesign => (dod === null ? templateDesign(id) : withValue(templateDesign(id), 'power.dod', dod));

  it.each(cases)('%s (depth allowed %s): is too deep when it reads deeper than allowed, and only then', (id, dod) => {
    const d = of(id, dod), f = designFigures(d, JD0), allowed = d.power.dod;
    const deep = f.power.topFace ? 'build.sat.warn.batteryDeepUp' : 'build.sat.warn.batteryDeep';
    const wrong: string[] = [];
    for (const depth of [...steps(allowed - 0.004, allowed + 0.004, 0.00004), allowed, allowed + 5.6e-17, allowed + 1e-12, allowed + 2e-9]) {
      const says = satelliteChecks(d, withDepth(d, f, depth));
      const over = shownShare(depth) > shownShare(allowed);
      if ((battery(says).join() === deep) !== over) wrong.push(`${depth} reads ${sayFig({ value: depth, unit: 'fraction' })} of ${sayFig({ value: allowed, unit: 'fraction' })}, and the page says ${battery(says).join() || 'nothing'}`);
      wrong.push(...equalNumbers(says, String(depth)));
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('is still too deep when it is: 30.1 % of 30.0 %', () => {
    const d = of('sentinel2', null), f = designFigures(d, JD0);
    const says = satelliteChecks(d, withDepth(d, f, 0.301)).filter((s) => s.key === 'build.sat.warn.batteryDeep');
    expect(says.map((s) => s.level)).toEqual(['warn']);
    expect(saySat(says[0])).toMatch(/30\.1.%.*30\.0.%/);
  });

  it.each(['sentinel2', 'gistda-theos2', 'thaicom8', 'rtaf-napa2'])('%s: near the whole battery, no sentence asks for the capacity that is there, and a battery that cannot carry the loads is told so', (id) => {
    // the capacity needed at the depth allowed is not the capacity drawn: only here is the depth allowed the whole of it
    const d = withValue(templateDesign(id), 'power.dod', 1), f = designFigures(d, JD0);
    const wrong: string[] = [];
    for (const depth of [...steps(0.998, 1.004, 0.0001), 1, 1 + 2.2e-16, 1 + 1e-9]) {
      const g = withDepth(d, f, depth), says = satelliteChecks(d, g);
      wrong.push(...equalNumbers(says, String(depth)));
      const need = sayFig(g.power.batteryNeeded), have = sayFig(g.power.battery);
      if (read(need) > read(have) && shownShare(depth) > 100 && !battery(says).length) wrong.push(`${depth}: needs ${need}, has ${have}, and the page says nothing`);
      if (depth <= 1 && battery(says).length) wrong.push(`${depth}: enough, and the page says ${battery(says).join()}`);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    const fails = satelliteChecks(d, withDepth(d, f, 1.2)).filter((s) => s.key.startsWith('build.sat.warn.battery'));
    expect(fails.map((s) => s.level)).toEqual(['fail']);
  });
});

describe('the rows of the requirements page', () => {
  /** The orbits the readers opened: passing on the page's own form, and warned of on the bench (753, 720, 639, 561 and 500 km). */
  const OPENED: readonly (readonly [string, readonly (readonly [number, number])[]])[] = [
    ['sentinel2', [[72, 5], [29, 2], [59, 4], [15, 1], [76, 5]]],
    ['gistda-theos2', [[59, 4], [15, 1], [76, 5]]],
  ];
  const open = (template: string, revs: number, days: number): { d: SatelliteDesign; says: SatText[]; km: number } => {
    const form = { ...DEFAULT_FORM, template }, tpl = templateDesign(template), req = missionRequirements(form);
    const row = tradeRow(req, tpl, { revs, days }, tradeOptionsFor(form, JD0, null))!;
    expect(row.meets, `${template} ${revs}/${days} passes on the page`).toBe(true);
    const opened = benchDesign(tpl, row, req, JD0, form.activity, 'opened', 'Opened');
    if (!opened.ok) throw new Error(opened.key);
    return { d: opened.design, says: satelliteChecks(opened.design, opened.figures), km: row.altitude / 1e3 };
  };

  it.each(OPENED)('%s: an orbit that the table passes opens with no word against its downlink or its battery', (template, cycles) => {
    const said: string[] = [];
    for (const [revs, days] of cycles) {
      const { says, km } = open(template, revs, days);
      for (const s of says) if (PAIRS[s.key]) said.push(`${km.toFixed(0)} km: ${saySat(s)}`);
    }
    expect(said).toEqual([]);
  }, 60_000);

  it('Sentinel-2 opened at 720 km and brought down to 700 km: nothing is over or under itself', () => {
    const { d } = open('sentinel2', 29, 2);
    const wrong: string[] = [];
    for (const km of [719, 715, 710, 705, 700, 690]) {
      let low = withValue(d, 'orbit.perigee', km * 1e3);
      low = withValue(low, 'orbit.apogee', km * 1e3);
      wrong.push(...equalNumbers(satelliteChecks(low, designFigures(low, JD0)), `${km} km`));
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  }, 60_000);
});

describe('what does not change', () => {
  it('SMAP\'s array is still 3.3 % short of its loads, and the page still says so in red', () => {
    // on the design date of docs/VALIDATION.md's table of the seven satellites
    const d = templateDesign('smap'), f = designFigures(d, julianDate(new Date(Date.UTC(2026, 9, 1))));
    expect(sayFig(f.power.margin!)).toMatch(/^[-−]3\.3.%$/);
    expect(satelliteChecks(d, f).filter((s) => s.key === 'build.sat.warn.power').map((s) => s.level)).toEqual(['fail']);
  });

  it('the seven satellites have no word against their downlink or their battery', () => {
    for (const id of ['rtaf-napa2', 'gistda-theos2', 'thaicom8', 'sentinel2', 'goes16', 'galileo', 'smap']) {
      const d = templateDesign(id), says = satelliteChecks(d, designFigures(d, JD0));
      expect(link(says), id).toEqual([]);
      expect(battery(says), id).toEqual([]);
    }
  });
});
