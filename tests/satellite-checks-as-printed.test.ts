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
 *
 * The solar array, the Δv and the wheel are held to the same rule since the
 * last points of 31 December 2026. An orbit that the table passes, brought
 * down by a kilometre, was told in red that "the array gives 1,829 W, and the
 * loads need 1,829 W": the array is a hair short of what it was sized for. The
 * figures are rounded here as `sayFig` prints them, halves too, since a
 * student types a wheel of 1.005 N·m·s. What is really short keeps its
 * sentence word for word. So is the camera: the page sizes the lens until its
 * blur is the pixel, and "the 0.04 m aperture blurs detail finer than 9.99 m:
 * the pixels' 9.99 m is out of reach" came of a difference of 4e-16.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setLang } from '../src/i18n';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';
import { LINK_MARGIN_THRESHOLD } from '../src/orbit/link';
import { julianDate } from '../src/physics/orbital';
import { linkDiagram } from '../src/design/satellite-diagrams';
import { DEFAULT_FORM, benchDesign, missionRequirements, templateDesign, tradeOptionsFor } from '../src/design/requirements-page';
import { tradeRow } from '../src/design/requirement-trades';
import { designFigures, printed, printsOver, satelliteChecks, withChoice, withValue, type SatText, type SatelliteFigures } from '../src/design/satellite-model';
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
function read(text: string): number {
  const n = Number.parseFloat(text.replace(/−/g, '-').replace(/,/g, ''));
  // "4.73 × 10⁻⁴"
  const power = /× 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(text)?.[1];
  return power ? Number(`${n}e${[...power].map((c) => (c === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join('')}`) : n;
}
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
  'build.sat.warn.power': ['have', 'need'],
  'build.sat.warn.dv': ['available', 'required'],
  'build.sat.warn.wheel': ['have', 'need'],
  'build.sat.warn.aperture': ['diff', 'gsd'],
};
/** Every sentence among these whose two numbers read the same, in the three languages ("10.00 W" and "10.0 W" too). */
function equalNumbers(says: readonly SatText[], what: string): string[] {
  const out: string[] = [];
  for (const lang of ['en', 'ru', 'th'] as const) {
    setLang(lang);
    for (const s of says) {
      const pair = PAIRS[s.key];
      if (!pair) continue;
      const [a, b] = pair.map((k) => sayFig(s.values[k] as never));
      if (a === b || (lang === 'en' && read(a) === read(b))) out.push(`${what}: ${saySat(s)}`);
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

/** One check that sets what the design has against what it needs, with both put in by hand: the figures follow them as in the model. */
interface Held {
  key: string;
  unit: 'W' | 'm/s' | 'N·m·s';
  /** needs of the sizes the satellites have, and the last printed digit there */
  needs: readonly (readonly [number, number])[];
  put(d: SatelliteDesign, f: SatelliteFigures, have: number, need: number): { d: SatelliteDesign; f: SatelliteFigures };
}
const HELD: readonly (readonly [string, Held])[] = [
  ['the solar array', {
    key: 'build.sat.warn.power', unit: 'W', needs: [[8.0337, 0.01], [45.27, 0.1], [598.4, 1], [1829.2, 1], [5104.3, 1]],
    put: (d, f, have, need) => ({ d, f: { ...f, power: { ...f.power, eolPower: { value: have, unit: 'W' }, required: { value: need, unit: 'W' }, margin: { value: have / need - 1, unit: 'fraction' } } } }),
  }],
  ['the tanks', {
    key: 'build.sat.warn.dv', unit: 'm/s', needs: [[31.93, 0.1], [31.96, 0.1], [184.84, 0.1], [2549.81, 0.1]],
    put: (d, f, have, need) => ({ d, f: { ...f, dv: { ...f.dv, available: { value: have, unit: 'm/s' }, required: { value: need, unit: 'm/s' }, margin: { value: have - need, unit: 'm/s' } } } }),
  }],
  ['the wheel', {
    key: 'build.sat.warn.wheel', unit: 'N·m·s', needs: [[0.000473, 0.000001], [0.00473, 0.00001], [0.0237, 0.001], [0.5312, 0.001], [8.243, 0.01], [25.03, 0.01]],
    put: (d, f, have, need) => ({
      d: withValue(d, 'adcs.wheelH', have),
      f: { ...f, attitude: { ...f.attitude, wheelNeeded: { value: need, unit: 'N·m·s' }, biasNeeded: null, wheelMargin: { value: have / need, unit: 'ratio' } } },
    }),
  }],
];

describe.each(HELD)('%s, held to what the design needs', (_what, h) => {
  const d = templateDesign('sentinel2'), f = designFigures(d, JD0);
  const reads = (value: number): number => read(sayFig({ value, unit: h.unit }));
  const said = (have: number, need: number): { says: SatText[]; short: boolean } => {
    const put = h.put(d, f, have, need), says = satelliteChecks(put.d, put.f);
    return { says, short: says.some((s) => s.key === h.key) };
  };

  it('is short when it reads short, and only then', () => {
    const wrong: string[] = [];
    for (const [need, digit] of h.needs) {
      for (const have of [...steps(need - 2.5 * digit, need + 2.5 * digit, 0.02 * digit), need, need * (1 - 1e-15), need * (1 - 1e-6)]) {
        const { says, short } = said(have, need);
        if (short !== reads(have) < reads(need)) wrong.push(`${have} of ${need} reads ${sayFig({ value: have, unit: h.unit })} of ${sayFig({ value: need, unit: h.unit })}, and the page says ${short ? 'it is short' : 'nothing'}`);
        wrong.push(...equalNumbers(says, `${have} of ${need}`));
        // what is missing is a number too, not 0.0
        const more = says.find((s) => s.key === 'build.sat.warn.dv')?.values.short;
        if (more && !(read(sayFig(more as never)) > 0)) wrong.push(`${have} of ${need}: ${saySat(says.find((s) => s.key === h.key)!)}`);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('is still short when it is, by one of its last printed digits', () => {
    for (const [need, digit] of h.needs) expect(said(need - 1.6 * digit, need).short, String(need)).toBe(true);
  });
});

describe('the wheel of a satellite steadied by its spin', () => {
  it('is held to the momentum that the spin needs', () => {
    const d = withChoice(templateDesign('sentinel2'), 'mode', 'spin'), f = designFigures(d, JD0), need = f.attitude.biasNeeded!.value;
    expect(f.attitude.wheelNeeded).toBeNull();
    const says = (wheel: number): boolean => satelliteChecks(withValue(d, 'adcs.wheelH', wheel), f).some((s) => s.key === 'build.sat.warn.wheel');
    expect([says(need * 0.98), says(need), says(need * 1.02)]).toEqual([true, false, false]);
  });
});

describe('what the aperture resolves, set against the pixels', () => {
  const d = templateDesign('sentinel2'), f = designFigures(d, JD0);
  /** The design with the aperture that resolves `diff` m from where the camera is worked. */
  const lens = (diff: number): SatelliteDesign => withValue(d, 'payload.aperture', (d.payload!.aperture * f.camera!.diffraction.value) / diff);
  it.each([0.5, 1.37, 9.825, 9.99, 57.3, 240, 480])('pixels of %f m: the lens limits them when it reads coarser, and only then', (gsd) => {
    const sharp = withValue(d, 'payload.focalLength', (d.payload!.focalLength * f.camera!.gsd.value) / gsd);
    const wrong: string[] = [];
    let limits = 0;
    for (const off of [...steps(-0.02, 0.02, 0.0005), 0, 4e-16, -4e-16, 1e-9]) {
      const g = withValue(sharp, 'payload.aperture', lens(gsd * (1 + off)).payload!.aperture), fig = designFigures(g, JD0), c = fig.camera!;
      const says = satelliteChecks(g, fig), told = says.some((s) => s.key === 'build.sat.warn.aperture');
      const a = sayFig(c.diffraction), b = sayFig(c.gsd);
      if (told !== (a !== b && c.diffraction.value > c.gsd.value)) wrong.push(`${a} over ${b}, and the page says ${told ? 'the lens limits it' : 'nothing'}`);
      if (told !== (c.limitedBy === 'aperture')) wrong.push(`${a} over ${b}: the sentence and the figures' row part`);
      wrong.push(...equalNumbers(says, `${gsd} m`));
      limits += Number(told);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    expect(limits).toBeGreaterThan(20);
  }, 60_000);

  it('is read in metres and in kilometres as the page prints it', () => {
    for (const m of [0.004, 0.5049, 9.994, 9.996, 10.04, 99.96, 100.4, 999.4, 999.6, 1000, 1234, 9_996, 12_340, 99_960, 123_400, 35_786_000]) {
      const text = sayFig({ value: m, unit: 'm' });
      expect(printed({ value: m, unit: 'm' }).shown, text).toBeCloseTo(read(text) * (/km/.test(text) ? 1000 : 1), 6);
    }
    expect(printsOver('m', 1234, 1231)).toBe(false);
    expect(printsOver('m', 1250, 1234)).toBe(true);
  });

  it('a lens as fine as the pixels is no finer: the row says that it is no coarser', () => {
    for (const [dict, words] of [[en, /no coarser than/], [ru, /не крупнее/], [th, /ไม่หยาบกว่า/]] as const) expect(dict['build.sat.r.limitPixels']).toMatch(words);
  });
});

describe('numbers as a student types them', () => {
  it('a wheel typed as the need reads is enough, halves in the last digit too', () => {
    const d = templateDesign('sentinel2'), wheel = HELD[2][1], f = designFigures(d, JD0), wrong: string[] = [];
    // the box's number, and a need that is more and reads the same
    for (const [have, need] of [[0.000473, 0.00047349], [0.0125, 0.01301], [0.5005, 0.50102], [1.005, 1.0061], [1.015, 1.0202], [8.325, 8.3341]]) {
      expect(sayFig({ value: have, unit: 'N·m·s' }), String(have)).toBe(sayFig({ value: need, unit: 'N·m·s' }));
      const put = wheel.put(d, f, have, need);
      wrong.push(...satelliteChecks(put.d, put.f).filter((s) => s.key === wheel.key).map(saySat));
    }
    expect(wrong).toEqual([]);
  });

  it('no battery at all, and no wheel, are still short', () => {
    const d = withValue(templateDesign('sentinel2'), 'power.batteryWh', 0), says = satelliteChecks(d, designFigures(d, JD0));
    expect(battery(says)).toEqual(['build.sat.warn.battery']);
    expect(printsOver('fraction', Infinity, 0.3)).toBe(true);
    const still = withValue(templateDesign('sentinel2'), 'adcs.wheelH', 0);
    expect(satelliteChecks(still, designFigures(still, JD0)).map((s) => s.key)).toContain('build.sat.warn.wheel');
  });

  it('a depth of 30.25 % typed for the battery is not over itself', () => {
    const d = withValue(templateDesign('sentinel2'), 'power.dod', 0.3025), f = designFigures(d, JD0);
    expect(battery(satelliteChecks(d, withDepth(d, f, 0.3034)))).toEqual([]);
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

  it.each(OPENED)('%s: an orbit that the table passes opens with no word against its downlink, its battery or its array', (template, cycles) => {
    const said: string[] = [];
    for (const [revs, days] of cycles) {
      const { says, km } = open(template, revs, days);
      // (THEOS-2's Δv is really short of a controlled re-entry, which the table does not ask for)
      for (const s of says) if (PAIRS[s.key] && s.key !== 'build.sat.warn.dv') said.push(`${km.toFixed(0)} km: ${saySat(s)}`);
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

describe('an orbit that the table passes, brought down on the bench', () => {
  /** Sentinel-2's at 720, 666 and 440 km and THEOS-2's at 639 km: a kilometre lower the array gives what the loads need, to the watt. */
  it.each([['sentinel2', 29, 2], ['sentinel2', 44, 3], ['sentinel2', 77, 5], ['gistda-theos2', 59, 4]] as const)('%s, %i revolutions in %i days: no number is short of itself', (template, revs, days) => {
    const form = { ...DEFAULT_FORM, template }, tpl = templateDesign(template), req = missionRequirements(form);
    const row = tradeRow(req, tpl, { revs, days }, tradeOptionsFor(form, JD0, null))!;
    expect(row.meets).toBe(true);
    const opened = benchDesign(tpl, row, req, JD0, form.activity, 'opened', 'Opened');
    if (!opened.ok) throw new Error(opened.key);
    const wrong: string[] = [];
    let short = 0;
    for (const down of [0, 1, 2, 5, 10, 20]) {
      const h = row.altitude - down * 1e3, low = withValue(withValue(opened.design, 'orbit.perigee', h), 'orbit.apogee', h), f = designFigures(low, JD0);
      const says = satelliteChecks(low, f);
      wrong.push(...equalNumbers(says, `${down} km down`));
      const red = says.some((s) => s.key === 'build.sat.warn.power');
      if (red !== read(sayFig(f.power.eolPower)) < read(sayFig(f.power.required))) wrong.push(`${down} km down: ${sayFig(f.power.eolPower)} of ${sayFig(f.power.required)}, and the page says ${red ? 'it is short' : 'nothing'}`);
      short += Number(red);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
    // twenty kilometres down it is a few watts short, and is told so
    expect(short).toBeGreaterThan(0);
  }, 60_000);
});

describe('the radio diagram\'s caption', () => {
  it('says at exactly the floor that the margin is at or over it', () => {
    expect(en['build.sat.diagram.linkCloses']).toMatch(/\bat or over\b/);
    expect(ru['build.sat.diagram.linkCloses']).toMatch(/не ниже/);
    expect(th['build.sat.diagram.linkCloses']).toMatch(/ไม่ต่ำกว่า/);
  });
});

describe('what does not change', () => {
  const OCTOBER = julianDate(new Date(Date.UTC(2026, 9, 1)));
  /** A sentence as it reads, whatever its spaces are. */
  const plain = (s: SatText): string => `${s.level}: ${saySat(s).replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/[\u200b\u2060]/g, '')}`;
  const shorts = (d: SatelliteDesign, jd: number): string[] => satelliteChecks(d, designFigures(d, jd)).filter((s) => PAIRS[s.key]).map(plain);

  it('what is really short is told word for word as before: SMAP\'s array and its Δv, THEOS-2\'s Δv and its lens, and nothing on the other five', () => {
    expect(shorts(templateDesign('smap'), OCTOBER)).toEqual([
      'fail: At the end of its life the array gives 1,541 W in sunlight, and the loads need 1,593 W: it needs 8.17 m² of panels.',
      'warn: The tanks hold 190.0 m/s; the Δv budget needs 202.7 m/s, 12.6 m/s more.',
    ]);
    expect(shorts(templateDesign('gistda-theos2'), OCTOBER)).toEqual([
      'warn: The tanks hold 149.2 m/s; the Δv budget needs 184.8 m/s, 35.6 m/s more.',
      'warn: The 0.50 m aperture blurs detail finer than 0.83 m: the pixels\' 0.50 m is out of reach.',
    ]);
    for (const id of ['rtaf-napa2', 'thaicom8', 'sentinel2', 'goes16', 'galileo']) expect(shorts(templateDesign(id), OCTOBER), id).toEqual([]);
  }, 60_000);

  it('so is Sentinel-2\'s Δv in the 440 km orbit that the table passes', () => {
    const form = { ...DEFAULT_FORM, template: 'sentinel2' }, tpl = templateDesign('sentinel2'), req = missionRequirements(form);
    const row = tradeRow(req, tpl, { revs: 77, days: 5 }, tradeOptionsFor(form, JD0, null))!;
    const opened = benchDesign(tpl, row, req, JD0, form.activity, 'opened', 'Opened');
    if (!opened.ok) throw new Error(opened.key);
    expect(shorts(opened.design, JD0)).toEqual(['warn: The tanks hold 266.6 m/s; the Δv budget needs 285.4 m/s, 18.8 m/s more.']);
  }, 60_000);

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
  }, 60_000);
});
