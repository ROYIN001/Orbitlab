/**
 * Every estimate on the satellite pages says what kind of estimate it is, in
 * the reader's own language (S20 Phase 5, the owner's "go on mending" of 31
 * December 2026; walk of the page, rulings F2 and U3). Written from the
 * rulings, before the code.
 *
 * - THE KINDS are nine and no more: `sister` (from satellites on the same
 *   bus), `rule` (this page's array rule), `closes` (set so that the design
 *   closes), `workedOut` (taken or worked out from published figures), `part`
 *   (the maker of the part), `receiver` (a usual ground receiver), `typical`
 *   (a usual value for this kind of satellite), `chosen` (chosen by this page) and, since the
 *   second round, `leftEmpty` (a box that this orbit does not need). Which
 *   figure has which is recorded, satellite by satellite, in
 *   tests/fixtures/satellites/estimate-kinds.json (satellite-estimate-kinds).
 * - EVERY ESTIMATE HAS ONE: each number and each menu of each template, the
 *   seven that flew and the seven before them. A path in no list is `typical`.
 *   A template's `why` names estimates only. A sourced figure and one of the
 *   student's have none.
 * - THE WORDS: `sat.why.<kind>` in three languages, in that language's letters,
 *   one sentence of at most 140 characters, no em dash, no two alike.
 * - THAICOM 8's kinds follow the "From" column of the brief's §5.1, where that
 *   settles them; the rest are held to be one of the nine.
 * - THE EVIDENCE stays the source's own English text, and neither it nor a word
 *   of the satellite pages names a file or a function of this repository, or
 *   uses what was read on two sites whose robots files bar this kind of reader.
 */
import { describe, expect, it } from 'vitest';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES, satelliteTemplateById } from '../src/data/satellite-templates';
import { SATELLITE_FIELDS, designFromTemplate, fieldOrigin, valueAt, withValue } from '../src/design/satellite-model';
import type { SatelliteDesign, SatelliteTemplate } from '../src/design/satellite-spec';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';

const KINDS = ['sister', 'rule', 'closes', 'workedOut', 'part', 'receiver', 'typical', 'chosen', 'leftEmpty'];
const DICTS = { en, ru, th } as unknown as Record<string, Record<string, string>>;
const EVERY = [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES];
/** The menus, which carry marks as the numbers do. */
const MENUS = ['power.mount', 'power.regulation', 'power.payloadInEclipse', 'adcs.mode', 'comms.station'];

type Origin = { kind: string; why?: string; source?: string };
const design = (id: string): SatelliteDesign => designFromTemplate(id, 'x', 'x');
const origin = (d: SatelliteDesign, path: string): Origin => fieldOrigin(d, path) as Origin;
const whyOf = (t: SatelliteTemplate): Record<string, string> => (t as { why?: Record<string, string> }).why ?? {};
/** The paths of a design that have a mark. */
const marked = (d: SatelliteDesign): string[] => [...SATELLITE_FIELDS.map((f) => f.path).filter((p) => valueAt(d, p) !== undefined), ...MENUS];

describe('why a figure is an estimate', () => {
  it('is one of nine kinds, for every estimate of every satellite', () => {
    for (const t of EVERY) {
      const d = design(t.id);
      const without = marked(d).filter((path) => { const o = origin(d, path); return o.kind === 'estimate' && !KINDS.includes(o.why ?? ''); });
      expect(without, `${t.id}: estimates without a kind`).toEqual([]);
    }
  });

  it('is on estimates only, and is "typical" where the template gives none', () => {
    for (const t of EVERY) {
      const d = design(t.id), why = whyOf(t);
      for (const [path, kind] of Object.entries(why)) {
        expect(KINDS, `${t.id} ${path}`).toContain(kind);
        expect(origin(d, path), `${t.id} ${path}`).toMatchObject({ kind: 'estimate', why: kind });
      }
      for (const path of marked(d)) {
        const o = origin(d, path);
        if (o.kind !== 'estimate') expect(o.why, `${t.id} ${path}`).toBeUndefined();
        else if (!why[path]) expect(o.why, `${t.id} ${path}`).toBe('typical');
        // no figure that is there is one left empty
        expect(o.why === 'leftEmpty' && valueAt(d, path) !== undefined, `${t.id} ${path}: ${o.why}`).toBe(false);
        // what the source says is still the evidence
        expect(o.source, `${t.id} ${path}`).toBe(t.sources[path]);
      }
    }
  });

  it('goes with the number: a student\'s own has none, and the template\'s typed again has its own again', () => {
    const d = design('thaicom8');
    const mine = withValue(d, 'bus.dryMass', 1300);
    expect(origin(mine, 'bus.dryMass')).toEqual({ kind: 'yours' });
    expect(origin(withValue(mine, 'bus.dryMass', d.bus.dryMass), 'bus.dryMass')).toMatchObject({ kind: 'estimate', why: 'sister' });
  });

  it('is what the brief\'s §5.1 says of Thaicom 8', () => {
    const d = design('thaicom8');
    const kinds: Record<string, string> = {
      // its rule, step 1: the figure of its twins on the same bus
      'bus.dryMass': 'sister', 'power.arrayArea': 'sister', 'power.mount': 'sister', 'power.batteryWh': 'sister', 'power.busW': 'sister', 'comms.txPowerW': 'sister', 'comms.txAntennaD': 'sister',
      // the most that neither the array nor the battery is short of
      'power.payloadW': 'closes',
      // the lift-off mass less the dry one
      'propulsion.propellant': 'workedOut',
      'power.degPerYear': 'rule',
      'power.cellEff': 'part', 'propulsion.thrust': 'part', 'propulsion.isp': 'part',
      'comms.rxAntennaD': 'receiver', 'comms.rxNoiseK': 'receiver', 'comms.losses': 'receiver',
      'power.regulation': 'chosen',
    };
    const found = Object.fromEntries(Object.keys(kinds).map((path) => [path, origin(d, path).why]));
    expect(found).toEqual(kinds);
  });

  it('is the array\'s rule for the yearly loss of all seven, and a receiver where the station is not the satellite\'s own', () => {
    for (const t of SATELLITE_TEMPLATES) {
      const d = design(t.id);
      expect(origin(d, 'power.degPerYear').why, t.id).toBe('rule');
      // the packing may be counted or published; what is made of it is the rule's
      expect(['rule', 'sister', 'workedOut'], `${t.id} I_d`).toContain(origin(d, 'power.Id').why);
      if (/not one known to serve this satellite/.test(t.sources['comms.rxAntennaD'] ?? '')) {
        for (const path of ['comms.rxAntennaD', 'comms.rxNoiseK', 'comms.losses']) expect(origin(d, path).why, `${t.id} ${path}`).toBe('receiver');
      }
    }
  });
});

describe('the reason in the reader\'s language', () => {
  const letters: Record<string, RegExp> = { en: /[a-z]/i, ru: /[а-яё]/i, th: /[฀-๿]/ };

  it('is one short sentence for each kind, in three languages', () => {
    for (const [lang, dict] of Object.entries(DICTS)) {
      const said = KINDS.map((kind) => dict[`sat.why.${kind}`]);
      expect(KINDS.filter((_, k) => !said[k]), `${lang}: kinds without a sentence`).toEqual([]);
      expect(new Set(said).size, `${lang}: two kinds say the same`).toBe(KINDS.length);
      said.forEach((text, k) => {
        const at = `${lang} ${KINDS[k]}: ${text}`;
        expect(text, at).toMatch(letters[lang]);
        if (lang !== 'en') expect(text.replace(/I_d|Δv/g, ''), at).not.toMatch(/[a-z]{4,}/i);
        expect(text.length, at).toBeLessThanOrEqual(140);
        expect(text, at).not.toMatch(/—|[.!?] +\S/);
      });
    }
  });

  it('is not said for a kind there is not', () => {
    for (const [lang, dict] of Object.entries(DICTS)) {
      expect(Object.keys(dict).filter((k) => /^sat\.why\.\w+$/.test(k)).sort(), lang).toEqual(KINDS.map((k) => `sat.why.${k}`).sort());
    }
  });
});

describe('the texts behind the figures', () => {
  /** A path in this repository, or the name of one of its functions, outside an address. */
  const OURS = /\b(src|tests|scripts|docs)\/|\.tsx?\b|\b(arrayLossPerYear|inherentDegradation)\b/;
  const named = (text: string): string | undefined => OURS.exec(text.replace(/https?:\/\/\S+/g, ''))?.[0];
  /** What was read where this kind of reader is barred, and only there. */
  const BARRED = /gulfspacetech|thaicom\.net|24 TPE|\b2032\b/i;

  it('name no file of this repository', () => {
    const found = EVERY.flatMap((t) => Object.entries(t.sources).filter(([, text]) => named(text)).map(([path, text]) => `${t.id} ${path}: ${named(text)}`));
    expect(found).toEqual([]);
    for (const [lang, dict] of Object.entries(DICTS)) {
      expect(Object.entries(dict).filter(([k, text]) => /^(build\.(sat|req)|sat)\./.test(k) && named(text)).map(([k]) => `${lang} ${k}`)).toEqual([]);
    }
  });

  it('use nothing that was read on the two barred sites', () => {
    for (const t of EVERY) for (const [path, text] of Object.entries(t.sources)) expect(text, `${t.id} ${path}`).not.toMatch(BARRED);
    for (const [lang, dict] of Object.entries(DICTS)) {
      for (const [k, text] of Object.entries(dict)) if (/^(build\.sat|sat)\./.test(k)) expect(text, `${lang} ${k}`).not.toMatch(BARRED);
    }
    // the life its operator, its maker and SpaceX print, and no other
    const { sources } = satelliteTemplateById('thaicom8')!;
    for (const [path, text] of Object.entries(sources)) expect(text, path).not.toMatch(/\b1[68] years/);
  });

  it('have addresses that a link can take whole', () => {
    for (const t of EVERY) {
      for (const [path, text] of Object.entries(t.sources)) {
        for (const [address] of text.matchAll(/https?:\/\/[^\s,;)]+/g)) expect(() => new URL(address), `${t.id} ${path} ${address}`).not.toThrow();
      }
    }
  });
});
