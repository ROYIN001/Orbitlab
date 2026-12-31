/**
 * The reason that a mark opens, as the page writes it (S20 Phase 5, second
 * round of mends, 31 December 2026, rulings R2, R6 and R8), from
 * src/ui/build/satellite-origins.ts itself. A reader swapped two sentences in
 * its table of kinds, and 47 tests and four browser journeys passed: they all
 * took any of the kinds' sentences for the right one.
 *
 * - EACH FIGURE'S REASON is the sentence of its own kind, the one `fieldOrigin`
 *   gives for that field, and of no other, in three languages, for every figure
 *   of the seven satellites: under its own mark, and in its group's list.
 * - A SOURCED FIGURE has none of them.
 * - AN INCLINATION THE PAGE WORKED OUT AGAIN after the student changed the
 *   height is the page's: ↦, and a sentence that says it is from the height.
 *   One the student types is theirs.
 *
 * Vitest runs in `node`, so the calls that module makes on the DOM are answered
 * by the small stand-in below. The built page is in the journey satellite-marks.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLang, type Lang } from '../src/i18n';
import { SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { designFromTemplate, fieldOrigin, withValue } from '../src/design/satellite-model';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { markField, refreshOrigins } from '../src/ui/build/satellite-origins';
import KINDS from './fixtures/satellites/estimate-kinds.json';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';

/** An element: its text and children in order, its attributes, its neighbours and its click. */
class Element {
  readonly tagName: string;
  className = '';
  id = '';
  hidden = false;
  title = '';
  lang = '';
  type = '';
  readonly dataset: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly children: (Element | string)[] = [];
  parent: Element | null = null;
  private readonly clicks: (() => void)[] = [];
  constructor(tag: string) { this.tagName = tag.toUpperCase(); }
  get classList(): { contains(c: string): boolean } { return { contains: (c) => this.className.split(' ').includes(c) }; }
  get textContent(): string { return this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  set textContent(text: string) { this.replaceChildren(text); }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  getAttribute(k: string): string | null { return this.attrs[k] ?? null; }
  removeAttribute(k: string): void { delete this.attrs[k]; }
  addEventListener(on: string, run: () => void): void { if (on === 'click') this.clicks.push(run); }
  click(): void { for (const run of this.clicks) run(); }
  append(...nodes: (Element | string)[]): void {
    for (const n of nodes) {
      if (n instanceof Element && n.tagName === '#FRAGMENT') { this.append(...n.children.splice(0)); continue; }
      if (n instanceof Element) { n.remove(); n.parent = this; }
      this.children.push(n);
    }
  }
  replaceChildren(...nodes: (Element | string)[]): void {
    for (const c of this.children) if (c instanceof Element) c.parent = null;
    this.children.length = 0;
    this.append(...nodes);
  }
  remove(): void { if (this.parent) { this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; } }
  private put(at: number, node: Element): void { node.remove(); node.parent = this; this.children.splice(at, 0, node); }
  after(node: Element): void { this.parent!.put(this.parent!.children.indexOf(this) + 1, node); }
  before(node: Element): void { this.parent!.put(this.parent!.children.indexOf(this), node); }
  replaceWith(node: Element): void { this.before(node); this.remove(); }
  private beside(step: 1 | -1): Element | null { const all = this.parent?.elements() ?? []; return all[all.indexOf(this) + step] ?? null; }
  get nextElementSibling(): Element | null { return this.beside(1); }
  get previousElementSibling(): Element | null { return this.beside(-1); }
  elements(): Element[] { return this.children.filter((c): c is Element => c instanceof Element); }
  all(): Element[] { return this.elements().flatMap((c) => [c, ...c.all()]); }
  /** `tag`, `.class` and `.class[data-x]`, all that the module asks for */
  querySelectorAll(sel: string): Element[] {
    const [, tag, cls, data] = /^([a-z]*)(?:\.([\w-]+))?(?:\[data-(\w+)\])?$/.exec(sel)!;
    return this.all().filter((n) => (!tag || n.tagName === tag.toUpperCase()) && (!cls || n.classList.contains(cls)) && (!data || data in n.dataset));
  }
  querySelector(sel: string): Element | null { return this.querySelectorAll(sel)[0] ?? null; }
}

beforeEach(() => {
  vi.stubGlobal('HTMLElement', Element);
  vi.stubGlobal('document', { createElement: (tag: string) => new Element(tag), createDocumentFragment: () => new Element('#fragment'), documentElement: { lang: 'en' }, activeElement: null });
});
afterEach(() => { setLang('en'); vi.unstubAllGlobals(); });

const DICTS = { en, ru, th } as unknown as Record<Lang, Record<string, string>>;
const LANGS: readonly Lang[] = ['th', 'en', 'ru'];
const kinds = KINDS.kinds as Record<string, Record<string, string>>;
const design = (id: string): SatelliteDesign => designFromTemplate(id, 'x', 'x');
/** A text as it is read: whatever keeps a number with its unit is a space or nothing. */
const plain = (s: string): string => s.replace(/\u2060/g, '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
/** The kinds whose sentence is in `text`. */
const said = (lang: Lang, text: string): string[] => Object.keys(DICTS[lang]).filter((k) => /^sat\.why\.\w+$/.test(k) && plain(text).includes(plain(DICTS[lang][k]))).map((k) => k.slice('sat.why.'.length));

/** The box of `path` as the controls build it (`marked`, src/ui/build/satellite-controls.ts), its name standing for the path. */
function box(path: string): Element {
  const holder = new Element('div'), head = new Element('div');
  holder.className = 'bx-field bsat-field';
  Object.assign(holder.dataset, { origin: path, prefix: 'sx:', name: `<${path}>` });
  head.append(new Element('label'));
  holder.append(head);
  return holder;
}
/** What the page says of `path` when its mark is pressed, and the mark's own sign. */
function pressed(d: SatelliteDesign, path: string): { sign: string; text: string | null } {
  const root = new Element('div'), field = box(path);
  root.append(field);
  markField(field as unknown as HTMLElement, d);
  const mark = field.querySelector('.bsat-origin')!;
  mark.click();
  return { sign: mark.textContent, text: field.nextElementSibling?.querySelector('.bsat-why-say')?.textContent ?? null };
}

describe('the reason under a figure', () => {
  it('is the sentence of the kind that fieldOrigin gives for that field, and of no other', () => {
    for (const lang of LANGS) {
      setLang(lang);
      const wrong: string[] = [];
      for (const { id } of SATELLITE_TEMPLATES) {
        const d = design(id);
        for (const path of Object.keys(kinds[id])) {
          const o = fieldOrigin(d, path) as { kind: string; why?: string };
          const { sign, text } = pressed(d, path);
          const want = o.kind === 'estimate' ? [o.why] : [];
          if (sign !== (o.kind === 'estimate' ? '≈' : '✓') || JSON.stringify(said(lang, text ?? '')) !== JSON.stringify(want)) wrong.push(`${id} ${path}: ${o.why ?? o.kind}, and the page says ${sign} "${text}"`);
        }
      }
      expect(wrong, lang).toEqual([]);
    }
  });

  it('is the same in the list that a group\'s line opens, for every figure it names', () => {
    for (const lang of LANGS) {
      setLang(lang);
      for (const { id } of SATELLITE_TEMPLATES) {
        const d = design(id), paths = Object.keys(kinds[id]);
        const root = new Element('div'), grid = new Element('div');
        grid.className = 'bsat-fields';
        grid.append(...paths.map(box));
        root.append(grid);
        refreshOrigins(root as unknown as HTMLElement, d);
        root.querySelector('.bsat-origins-line')!.click();
        const items = root.querySelector('.bsat-origins-list')!.elements().map((li) => li.querySelector('.bsat-why-say')!.textContent);
        const wrong = paths.filter((path) => {
          const o = fieldOrigin(d, path) as { kind: string; why?: string }, mine = items.filter((text) => text.includes(`<${path}>`));
          return mine.length !== 1 || JSON.stringify(said(lang, mine[0])) !== JSON.stringify(o.kind === 'estimate' ? [o.why] : []);
        });
        expect(wrong, `${lang} ${id}`).toEqual([]);
      }
    }
  });
});

describe('an inclination that follows the height', () => {
  const HEIGHT: Record<Lang, RegExp> = { en: /\bheight\b|\baltitude\b/i, ru: /высот/i, th: /ความสูง/ };
  const YOURS: Record<Lang, string> = { en: en['build.sat.origin.yours'], ru: ru['build.sat.origin.yours'], th: th['build.sat.origin.yours'] };
  const moved = (d: SatelliteDesign, height: number): SatelliteDesign => withValue(withValue(d, 'orbit.apogee', height), 'orbit.perigee', height);

  it('has ↦ and says that the page worked it out from the height, after the student changed only the height', () => {
    for (const lang of LANGS) {
      setLang(lang);
      for (const id of ['gistda-theos2', 'sentinel2', 'smap', 'rtaf-napa2']) {
        const { sign, text } = pressed(moved(design(id), 700e3), 'orbit.inclination');
        expect(sign, `${lang} ${id}`).toBe('↦');
        expect(text ?? '', `${lang} ${id}`).toMatch(HEIGHT[lang]);
        // the height itself is the student's, in a word and with no mark to press
        expect(pressed(moved(design(id), 700e3), 'orbit.perigee')).toEqual({ sign: YOURS[lang], text: null });
      }
    }
  });

  it('is no longer the one set on the requirements page, once the height it was set for has changed', () => {
    const start = design('sentinel2'), { perigee, apogee, inclination } = start.orbit;
    const opened: SatelliteDesign = { ...start, required: { 'orbit.perigee': perigee, 'orbit.apogee': apogee, 'orbit.inclination': inclination } };
    for (const lang of LANGS) {
      setLang(lang);
      const set = DICTS[lang]['build.sat.origin.required.why'];
      const before = pressed(opened, 'orbit.inclination'), after = pressed(moved(opened, 700e3), 'orbit.inclination');
      expect([before.sign, before.text], lang).toEqual(['↦', expect.stringContaining(set)]);
      expect(after.sign, lang).toBe('↦');
      expect(after.text ?? '', lang).toMatch(HEIGHT[lang]);
      expect(after.text ?? '', lang).not.toContain(set);
    }
  });

  it('is the student\'s where they type it', () => {
    const typed = withValue(design('galileo'), 'orbit.inclination', 57);
    expect(pressed(typed, 'orbit.inclination')).toEqual({ sign: en['build.sat.origin.yours'], text: null });
  });
});
