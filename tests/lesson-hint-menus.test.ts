/**
 * What a design lesson's hint calls by name is on the page under that name.
 *
 * The held NAPA-2 lesson sent the student to the "Solar array" menu after the
 * menu had become "How the solar array is mounted" (S20 Phase 5, the last
 * points of 31 December 2026): the words were still in the dictionary, as the
 * name of a part of the drawing, but no menu had them. So a menu named in a
 * hint is held to the menus' own names (`MENU_FIELD`,
 * src/ui/build/satellite-controls.ts), in each of the three languages, and
 * anything else a hint quotes is held to that language's dictionary.
 */
import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';
import { MENU_FIELD } from '../src/ui/build/satellite-controls';

type Lang = 'en' | 'ru' | 'th';
const DICTS = { en, ru, th } as unknown as Record<Lang, Record<string, string>>;
const LANGS = ['en', 'ru', 'th'] as const;
/** The menus of the satellite designer and bench: the design's own, the satellite it starts from, and the rocket of "Fly it". */
const MENUS = [...Object.values(MENU_FIELD).map((m) => m.key), 'build.sat.template', 'build.sat.fly.vehicle'];

interface Lesson { id: string; kind?: string; hints?: Record<Lang, string>[] }
const FILES = import.meta.glob('../public/lessons/**/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const DESIGN = Object.values(FILES).flatMap((text) => (JSON.parse(text) as { lessons?: Lesson[] }).lessons ?? []).filter((l) => l.kind === 'design');

/** The names a text quotes, and whether it says that they are a menu's: the "X" menu, меню «X», เมนู "X". */
const quoted = (text: string): { name: string; menu: boolean }[] =>
  [...text.matchAll(/«([^»]+)»|"([^"]+)"|“([^”]+)”/g)].map((m) => ({
    name: m[1] ?? m[2] ?? m[3],
    menu: /(menu|меню|เมนู)\s*$/i.test(text.slice(0, m.index)) || /^\s*menu/i.test(text.slice(m.index + m[0].length)),
  }));
const said = (lang: Lang): { at: string; name: string; menu: boolean }[] =>
  DESIGN.flatMap((l) => (l.hints ?? []).flatMap((h, k) => quoted(h[lang]).map((q) => ({ at: `${l.id}, hint ${k + 1}`, ...q }))));

describe('the names in the hints of the design lessons', () => {
  it('are read from the lessons there are, the NAPA-2 example and those of the packs', () => {
    expect(DESIGN.map((l) => l.id)).toContain('example-napa2-power');
    expect(DESIGN.length).toBeGreaterThanOrEqual(6);
    // the NAPA-2 lesson names the menu of the mount in each language: without it the next test holds nothing
    for (const lang of LANGS) expect(said(lang).filter((q) => q.menu).map((q) => q.at), lang).toEqual(['example-napa2-power, hint 2']);
  });

  it.each(LANGS)('%s: a menu is called what the page calls it', (lang) => {
    const menus = MENUS.map((k) => DICTS[lang][k]);
    expect(menus.every(Boolean)).toBe(true);
    expect(said(lang).filter((q) => q.menu && !menus.includes(q.name)).map((q) => `${q.at}: "${q.name}"`)).toEqual([]);
  });

  it.each(LANGS)('%s: every other name is one of the page\'s texts', (lang) => {
    const texts = new Set(Object.values(DICTS[lang]));
    expect(said(lang).filter((q) => !texts.has(q.name)).map((q) => `${q.at}: "${q.name}"`)).toEqual([]);
  });

  it('the NAPA-2 lesson names the menu that sets how its cells are mounted', () => {
    for (const lang of LANGS) expect(said(lang).filter((q) => q.menu).map((q) => q.name), lang).toEqual([DICTS[lang][MENU_FIELD.mount.key]]);
  });
});
