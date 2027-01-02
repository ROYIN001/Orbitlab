/**
 * What each figure of the seven satellites rests on, one by one (S20 Phase 5,
 * second round of mends, 31 December 2026, rulings R1 and R2). Two readers had
 * swapped the kinds of whole satellites and no test saw it; and THEOS-2's page
 * said of 150 W that it was "taken from other satellites built on the same
 * bus", when it had stood in this site's earlier teaching design since before
 * anybody had read of those satellites. Written from the rulings.
 *
 * - THE KINDS are held path by path, for all seven, in
 *   tests/fixtures/satellites/estimate-kinds.json, which is kept by hand.
 * - A KIND IS HOW THE FIGURE CAME TO BE. What the earlier teaching design
 *   already had is `chosen`, its text says that it is kept from there, and
 *   another satellite stands beside it "for comparison" only.
 * - A BOX LEFT EMPTY on purpose, because the orbit does not need it, is
 *   `leftEmpty`: the node of an orbit over the equator, and THEOS-2's burn into
 *   place. It holds for as long as the orbit is that one.
 * - THE COUNTS the owner was told stay: a kind may change, a figure does not
 *   become sourced without a source.
 * - THE GENERAL SENTENCES claim no more than is true of every figure they stand
 *   over (`sat.why.*`).
 */
import { describe, expect, it } from 'vitest';
import KINDS from './fixtures/satellites/estimate-kinds.json';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES, satelliteTemplateById } from '../src/data/satellite-templates';
import { SATELLITE_FIELDS, designFromTemplate, fieldOrigin, readAt, withValue } from '../src/design/satellite-model';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';

const kinds = KINDS.kinds as Record<string, Record<string, string>>;
const design = (id: string): SatelliteDesign => designFromTemplate(id, 'x', 'x');
/** 'sourced', the kind of an estimate, or 'yours'. */
const kindOf = (d: SatelliteDesign, path: string): string => {
  const o = fieldOrigin(d, path) as { kind: string; why?: string };
  return o.kind === 'estimate' ? o.why! : o.kind;
};
const MENUS = ['power.mount', 'power.regulation', 'power.payloadInEclipse', 'adcs.mode', 'comms.station'];

/** The boxes the pages show of a design: a number, or a box left empty that this orbit or engine could fill. */
const shown = (d: SatelliteDesign): string[] => [
  ...SATELLITE_FIELDS.map((f) => f.path).filter((p) => readAt(d, p) !== undefined || (p === 'orbit.raan' && !d.orbit.sso) || (p === 'propulsion.insertionDv' && !!d.propulsion)),
  ...MENUS,
];

describe('the kind of every figure of the seven satellites', () => {
  it('is the one the fixture holds, path by path', () => {
    expect(Object.keys(kinds).sort()).toEqual(SATELLITE_TEMPLATES.map((t) => t.id).sort());
    for (const { id } of SATELLITE_TEMPLATES) {
      const d = design(id);
      expect(Object.fromEntries(shown(d).map((p) => [p, kindOf(d, p)])), id).toEqual(kinds[id]);
    }
  });

  it('leaves as many figures sourced, and as many estimated, as the owner was told', () => {
    const counts = (id: string): [number, number, number] => {
      const d = design(id), all = SATELLITE_FIELDS.map((f) => f.path).filter((p) => readAt(d, p) !== undefined);
      const sourced = all.filter((p) => kindOf(d, p) === 'sourced').length;
      return [sourced, all.length - sourced, all.length];
    };
    expect(counts('thaicom8')).toEqual([10, 30, 40]);
    expect(counts('goes16')).toEqual([27, 13, 40]);
    expect(counts('gistda-theos2')).toEqual([13, 33, 46]);
  });

  it('is "left empty" for the node of any orbit over the equator, and for no figure that has a value', () => {
    for (const t of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) {
      const d = design(t.id);
      const over = d.orbit.inclination === 0 && !d.orbit.sso;
      if (over) expect(kindOf(d, 'orbit.raan'), `${t.id}: the node`).toBe('leftEmpty');
      // Galileo's orbit has a node, and this page puts it at 0°
      else if (!d.orbit.sso) expect(kindOf(d, 'orbit.raan'), `${t.id}: the node`).toBe('chosen');
      for (const path of shown(d)) if (kindOf(d, path) === 'leftEmpty') expect(readAt(d, path), `${t.id} ${path}`).toBeUndefined();
    }
  });

  it('stops being "left empty, this orbit does not need it" when the orbit is tilted and does', () => {
    for (const id of ['thaicom8', 'goes16']) {
      const tilted = withValue(design(id), 'orbit.inclination', 5);
      expect(readAt(tilted, 'orbit.raan'), id).toBeUndefined();
      expect(kindOf(tilted, 'orbit.raan'), id).not.toBe('leftEmpty');
    }
  });
});

describe('a figure that this site already had', () => {
  /**
   * By satellite, the design that stood in its place, and the figures without a
   * source that stood there with the number they have now (git: 85fab371 for
   * the teaching designs, 368c7edc for GSAT-10, whose place Thaicom 8 took).
   */
  const KEPT: Record<string, [from: string, paths: string[]]> = {
    'gistda-theos2': ['theos2', ['power.payloadW', 'power.busW', 'power.arrayArea', 'power.batteryWh', 'propulsion.thrust', 'adcs.wheelH', 'adcs.pointingDeg', 'adcs.residualDipole', 'adcs.cpOffset',
      'comms.txAntennaD', 'comms.lineLoss', 'payload.bits']],
    'rtaf-napa2': ['napa2', ['lifeYears', 'power.batteryWh', 'adcs.wheelH', 'adcs.residualDipole', 'adcs.cpOffset', 'payload.bits']],
    sentinel2: ['earthObs', ['adcs.residualDipole', 'adcs.cpOffset', 'comms.lineLoss']],
    galileo: ['navigation', ['adcs.wheelH', 'adcs.residualDipole', 'adcs.cpOffset']],
    smap: ['science', ['adcs.residualDipole']],
    thaicom8: ['comsat', ['adcs.wheelH', 'adcs.residualDipole']],
  };
  /** Of `paths`, those whose source text on `id` is not as `wanted`, with the text. */
  const unlike = (id: string, paths: readonly string[], wanted: (text: string) => boolean): string[] => {
    const { sources } = satelliteTemplateById(id)!;
    return paths.filter((path) => !wanted(sources[path] ?? '')).map((path) => `${id} ${path}: ${(sources[path] ?? '').slice(0, 120)}`);
  };

  it('is in that earlier design with the same number, and is "chosen" here', () => {
    for (const [id, [from, paths]] of Object.entries(KEPT)) {
      const now = design(id), was = design(from);
      expect(paths.filter((path) => readAt(now, path) !== readAt(was, path)), `${id}: not the number of ${from}`).toEqual([]);
      expect(paths.filter((path) => kindOf(now, path) !== 'chosen').map((path) => `${path} ${kindOf(now, path)}`), `${id}: kept, and said to come from elsewhere`).toEqual([]);
    }
  });

  it('says of THEOS-2 that it is kept from the earlier design, and names PeruSat-1 and Sentinel-2 for comparison only', () => {
    const paths = KEPT['gistda-theos2'][1];
    expect(unlike('gistda-theos2', paths, (text) => /\bearlier\b/i.test(text)), 'do not say where the figure is from').toEqual([]);
    expect(unlike('gistda-theos2', paths, (text) => !/PeruSat-1|Sentinel-2/.test(text) || /\bfor comparison\b/i.test(text)), 'another satellite, not for comparison').toEqual([]);
    // the origins they were given afterwards
    expect(unlike('gistda-theos2', paths, (text) => !/Chosen (as (large as )?Sentinel|so that|a little)/.test(text)), 'an origin the figure did not have').toEqual([]);
  });

  it('gives no other satellite as its origin on the other six either', () => {
    const other = /PeruSat-1|Sentinel-2|GOES-16|SMAP|FireSat/;
    const found = Object.entries(KEPT).filter(([id]) => id !== 'gistda-theos2')
      .flatMap(([id, [, paths]]) => unlike(id, paths, (text) => !other.test(text) || /\b(earlier|kept|before|for comparison)\b/i.test(text)));
    expect(found).toEqual([]);
  });

  it('is told apart from the camera that stands in for one nobody published', () => {
    // THEOS-2's example camera, as NAPA-2's: a pixel and their number chosen, a focal length worked out for the published picture
    for (const id of ['gistda-theos2', 'rtaf-napa2']) {
      expect([kindOf(design(id), 'payload.pixelPitch'), kindOf(design(id), 'payload.focalLength')], id).toEqual(['chosen', 'workedOut']);
    }
    expect(kindOf(design('gistda-theos2'), 'payload.pixels')).toBe('chosen');
    // 2 W is twice 1 W, and not near it
    const tx = satelliteTemplateById('rtaf-napa2')!.sources['comms.txPowerW'];
    expect(tx).toMatch(/\b2 W\b.*\b1 W\b/);
    expect(tx).not.toMatch(/\bnear\b/i);
  });
});

describe('the general sentence of a kind', () => {
  const DICTS = { en, ru, th } as unknown as Record<'en' | 'ru' | 'th', Record<string, string>>;
  const say = (lang: 'en' | 'ru' | 'th', kind: string): string => DICTS[lang][`sat.why.${kind}`] ?? '';

  it('is only "chosen by this page" where the page chose', () => {
    expect([say('en', 'chosen'), say('ru', 'chosen'), say('th', 'chosen')]).toEqual(['Chosen by this page.', 'Выбрано этой страницей.', 'หน้านี้เลือกค่านี้เอง']);
  });

  it('does not say of a receiver that it is not known to serve the satellite: Thaicom 8\'s dish is sold for it', () => {
    expect(say('en', 'receiver')).toBe('A usual receiver on the ground.');
    expect(say('ru', 'receiver')).toMatch(/обычн/i);
    expect(say('ru', 'receiver')).not.toMatch(/,| не /);
    expect(say('th', 'receiver')).toMatch(/ทั่วไป/);
    expect(say('th', 'receiver')).not.toMatch(/ไม่/);
  });

  it('covers a figure taken as it is printed, where sources differ or give a part', () => {
    for (const word of [/\btaken\b/i, /\bworked out\b/i, /\bdiffer/i, /\bpart\b/i]) expect(say('en', 'workedOut')).toMatch(word);
    for (const word of [/опубликован/i, /расход|различ|отлича|разн/i, /част/i]) expect(say('ru', 'workedOut')).toMatch(word);
    for (const word of [/เผยแพร่/, /ต่าง|ไม่ตรง/, /บางส่วน|ส่วนเดียว|ส่วนหนึ่ง|ไม่ครบ/]) expect(say('th', 'workedOut')).toMatch(word);
  });

  it('says of an empty box that it is left empty because this orbit does not need it', () => {
    for (const word of [/\bleft empty\b/i, /\borbit\b/i, /\bneed/i]) expect(say('en', 'leftEmpty')).toMatch(word);
    for (const word of [/пуст/i, /орбит/i]) expect(say('ru', 'leftEmpty')).toMatch(word);
    for (const word of [/ว่าง/, /วงโคจร/]) expect(say('th', 'leftEmpty')).toMatch(word);
  });
});
