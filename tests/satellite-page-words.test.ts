/**
 * The satellite page's words in three languages (S20 Phase 5, the owner's "go
 * on mending" of 31 December 2026, rulings U2, U7, U10 and U11): a label that
 * said the opposite of its number, a number and its unit written two ways on
 * one page, and two satellites whose texts left the student with a riddle.
 * Written from the rulings, before the code; what stands on the screen is in
 * the browser journeys satellite-marks and satellite-answers.
 *
 * THE RIDDLE (U10): Explore warns that THEOS-2 lacks fuel for a controlled
 * re-entry, and the bench's lifetime tab brings it down without any. SMAP's
 * text says that a natural fall was planned, and the same tab has it still up.
 * Their texts now give what the tab gives. The runs below are the tab's own
 * request (the design's life and 25 years more, on the page's first date), so
 * a text cannot go on saying a year that the run no longer gives.
 *
 * THE SECOND ROUND (ruling R6 of the same day): the reader's own language says
 * that the packing of Thaicom 8's cells was counted on its maker's drawing; the
 * note on a rocket the app does not have says which one stands in its place;
 * a line that names menus speaks of values, not of numbers; the English source
 * texts write thousands with a comma, and the Thai texts quote with “ and ”.
 *
 * THE LAST POINTS of that day: the rocket that stands in for one the app does
 * not have cannot always fly the satellite (GOES-16 on Soyuz-2.1a). Then the
 * note says so, as the rest of its box does, and that another must be chosen.
 */
import { describe, expect, it } from 'vitest';
import { TEMPLATE_TEXT, designFromTemplate } from '../src/design/satellite-model';
import { designLifetimeRequest } from '../src/design/design-lesson-key';
import { runLifetimeJob } from '../src/physics/lifetime-job';
import { SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';

type Dict = Record<string, string>;
const DICTS = { en, ru, th } as unknown as Record<'en' | 'ru' | 'th', Dict>;
const LANGS = ['en', 'ru', 'th'] as const;
const YEAR = 365.25 * 86400;
const JD = 2461405.5; // 31 December 2026, 0 h UTC

/** The dictionary's texts on the satellite pages. */
const pages = (dict: Dict): [string, string][] => Object.entries(dict).filter(([k]) => /^(build\.sat|sat\.why)\./.test(k));

describe('what a label says', () => {
  it('calls I_d what is left after the array\'s own losses, not a loss', () => {
    expect(en['build.sat.f.Id']).toMatch(/left|remain/i);
    expect(en['build.sat.f.Id']).not.toMatch(/degradation/i);
    expect(ru['build.sat.f.Id']).toMatch(/оста[её]тся|остал/i);
    expect(th['build.sat.f.Id']).toMatch(/เหลือ/);
    expect(th['build.sat.f.Id']).not.toMatch(/การเสื่อมโดยธรรมชาติ/);
    // the field beside it is a loss, and still says so
    expect(en['build.sat.f.degPerYear']).toMatch(/lost|loss/i);
  });

  it('calls the battery\'s share what is used of it', () => {
    expect(en['build.sat.gl.battery']).toMatch(/used/i);
    expect(ru['build.sat.gl.battery']).toMatch(/использ|израсход|расход|потрач/i);
    expect(th['build.sat.gl.battery']).toMatch(/ใช้/);
  });

  it('calls the ground sample the picture\'s detail, by its usual letters', () => {
    for (const lang of LANGS) expect(DICTS[lang]['build.sat.gl.gsd'], lang).toMatch(/GSD/);
    expect(en['build.sat.gl.gsd']).toMatch(/detail/i);
    expect(ru['build.sat.gl.gsd']).toMatch(/детал|снимк|разреш/i);
    expect(th['build.sat.gl.gsd']).toMatch(/ละเอียด/);
  });

  it('keeps both marks\' words in the legend, beside the signs that stand for them on the figures', () => {
    const words = { en: [/estimate/i, /source/i], ru: [/оценк/i, /источник/i], th: [/ค่าประมาณ/, /มีแหล่งอ้างอิง/] };
    for (const lang of LANGS) for (const word of [...words[lang], /≈/, /[✓✔]/]) expect(DICTS[lang]['build.sat.origin.legend'], lang).toMatch(word);
  });
});

describe('what the second round asked of the words', () => {
  it('says in the reader\'s language that the packing of Thaicom 8\'s cells was counted on its maker\'s drawing', () => {
    const say = { en: [/\bcount/i, /\bdrawing\b/i, /\bcells?\b|\bpack/i], ru: [/считал|считан|подсч/i, /чертеж|рисунк/i, /элемент|ячеек|фотоэлемент/i], th: [/นับ/, /ภาพวาด|แบบ|ภาพ/, /เซลล์/] };
    for (const lang of LANGS) {
      const found = pages(DICTS[lang]).filter(([, text]) => text.split(/(?<=[.!?])\s/).some((part) => say[lang].every((word) => word.test(part))));
      expect(found.length, `${lang}: no text of the satellite pages says it`).toBeGreaterThan(0);
    }
  });

  it('says of a rocket that the app does not have which one it put in its place, and that another may be chosen', () => {
    const say = { en: [/\bplace\b|\binstead\b/i, /\b(may|can)\b/i], ru: [/вместо|замен/i, /мож/i], th: [/แทน/, /ได้/] };
    for (const lang of LANGS) {
      const text = DICTS[lang]['build.sat.fly.real.none'];
      for (const word of say[lang]) expect(text, lang).toMatch(word);
      // its name, or a place for the name of the one that is chosen
      expect(/Soyuz-2\.1a/.test(text) || new Set(text.match(/\{\w+\}/g)).size > 1, `${lang}: ${text}`).toBe(true);
    }
  });

  it('says of a stand-in that cannot fly the satellite that it stands there now, that it cannot, and that another must be chosen', () => {
    const say = {
      en: [/\bnow\b/i, /\bcannot\b/i, /\b(choose|must)\b/i], ru: [/сейчас|теперь/i, /не (выведет|сможет|может)/i, /выберите|нужно выбрать/i], th: [/ตอนนี้|ขณะนี้/, /ไม่ได้/, /ต้องเลือก|ให้เลือก/],
    };
    const mayChoose = { en: /\b(may|you can)\b/i, ru: /можно|можете/i, th: /เลือกลำอื่นได้/ };
    for (const lang of LANGS) {
      const text = DICTS[lang]['build.sat.fly.real.cannot'] ?? '';
      for (const word of say[lang]) expect(text, lang).toMatch(word);
      expect(text, lang).not.toMatch(mayChoose[lang]);
      expect([...new Set(text.match(/\{\w+\}/g))].sort(), lang).toEqual(['{name}', '{vehicle}']);
    }
  });

  it('speaks of values where the line names menus too', () => {
    const say = { en: [/\bvalues?\b/i, /\b(numbers?|figures?)\b/i], ru: [/значени/i, /числ|цифр/i], th: [/ค่า(ตั้งต้น|เริ่มต้น)/, /ตัวเลข/] } as const;
    for (const lang of LANGS) {
      const text = DICTS[lang]['build.sat.estimates.inputs'], [values, numbers] = say[lang];
      expect(text, lang).toMatch(values);
      expect(text, lang).not.toMatch(numbers);
    }
  });

  it('writes thousands with a comma in the English source texts, outside quotations and addresses', () => {
    const found: string[] = [];
    for (const s of SATELLITE_TEMPLATES) for (const [path, source] of Object.entries(s.sources)) {
      const text = source.replace(/https?:\/\/\S+/g, '').replace(/"[^"]*"|“[^”]*”/g, '');
      // not a year, not the number of a paper, a standard or a satellite (SP-1322, EN 302 307-1, paper 13005, GSAT0223)
      for (const m of text.matchAll(/(?<![\w.,/-])(?!(?:19|20)\d\d\b)\d{4,}(?:\.\d+)?(?![\w/-])|(?<![\w.,/-])\d{1,3}(?: \d{3})+(?![\w/-])/g)) {
        if (/(paper|EN|no\.|No\.|TM-?) $/.test(text.slice(0, m.index))) continue;
        found.push(`${s.id} ${path}: …${text.slice(Math.max(0, m.index - 12), m.index + m[0].length + 6)}…`);
      }
    }
    expect(found).toEqual([]);
  });

  it('quotes with curly marks in the Thai texts of the satellites', () => {
    const texts = Object.entries(DICTS.th).filter(([k]) => k.startsWith('build.sat.tpl.'));
    expect(texts.filter(([, text]) => /["']/.test(text)).map(([k]) => k)).toEqual([]);
    for (const id of ['gistda-theos2', 'smap']) expect(DICTS.th[TEMPLATE_TEXT[id].about], id).toMatch(/“[^“”]+”/);
  });
});

describe('a number and its unit', () => {
  it('are written in Thai as on the rest of the site: ตร.ม. and นิวตัน, and thousands with a comma', () => {
    const wrong = pages(th as Dict).filter(([, text]) => /ม²|\} ?N(?![·\w])|\d N(?![·\w])/.test(text) || /(^|[^\d.,])\d{4,} ?(กก|กม|ม\.|วัตต์|ตร)/.test(text) || /\d[  ]\d{3}(?!\d)/.test(text));
    expect(wrong.map(([k]) => k)).toEqual([]);
  });

  it('are written in Russian with Russian letters', () => {
    expect(pages(ru as Dict).filter(([, text]) => /(\d|\}) ?(N|W|kg|km|m|s)(?![\w²·])/.test(text)).map(([k]) => k)).toEqual([]);
  });
});

describe('the texts of the seven satellites', () => {
  it('are in their own language, without the long dash', () => {
    for (const { id } of SATELLITE_TEMPLATES) for (const lang of LANGS) {
      const text = DICTS[lang][TEMPLATE_TEXT[id].about];
      expect(text, `${lang} ${id}`).not.toMatch(/—/);
      expect(text, `${lang} ${id}`).toMatch({ en: /[a-z]/i, ru: /[а-яё]/i, th: /[฀-๿]/ }[lang]);
    }
  });

  /** The year the design falls after launch, by the bench's lifetime tab, or null while it is still up when the run ends. */
  async function falls(id: string): Promise<{ years: number | null; ran: number }> {
    const d = designFromTemplate(id, 'x', 'x'), ran = d.lifeYears + 25;
    const { lifetime } = await runLifetimeJob(designLifetimeRequest(d, JD, 'moderate', ran)!, new AbortController().signal, () => {});
    return { years: lifetime === null ? null : lifetime / YEAR, ran };
  }
  const tab = { en: /lifetime tab/i, ru: /вкладк\S* «?.{0,20}жизн/i, th: /แท็บ.{0,20}อายุ/ };

  it('tell the student of THEOS-2 that the air brings it down in time, in the years the lifetime tab gives', async () => {
    const { years, ran } = await falls('gistda-theos2');
    expect(years).not.toBeNull();
    // within the 25 years that ask for no burn
    expect(years!).toBeLessThan(25);
    expect(years!).toBeLessThan(ran);
    for (const lang of LANGS) {
      const about = DICTS[lang][TEMPLATE_TEXT['gistda-theos2'].about];
      expect(about, lang).toMatch(tab[lang]);
      expect(about, lang).toMatch(new RegExp(`(^|\\D)${Math.round(years!)}(\\D|$)`));
    }
  }, 120_000);

  it('tell the student of SMAP that the lifetime tab still has it up when its run ends, and that NASA planned a natural fall', async () => {
    const { years, ran } = await falls('smap');
    expect(years).toBeNull();
    expect(ran).toBe(28);
    const planned = { en: /natural/i, ru: /естественн/i, th: /ธรรมชาติ/ };
    for (const lang of LANGS) {
      const about = DICTS[lang][TEMPLATE_TEXT.smap.about];
      expect(about, lang).toMatch(tab[lang]);
      expect(about, lang).toMatch(/(^|\D)28(\D|$)/);
      expect(about, lang).toMatch(planned[lang]);
    }
  }, 120_000);
});
