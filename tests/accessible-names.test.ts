/**
 * AF-5 (M-LAUNCH-089): an element that shows a word is named by that word,
 * not by its tooltip (WCAG 2.5.3); an icon-only element is named by its
 * tooltip; none is left without a name. Read from index.html as shipped.
 */
import { describe, expect, it } from 'vitest';
import INDEX from '../index.html?raw';
import { namedByTitle, type TitledElement } from '../src/ui/accessible-name';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';

interface Parsed extends TitledElement { id: string; tag: string; attrs: string; inner: string }

/** Every element of index.html with a tooltip key, its opening tag's attributes and its content. */
function titled(): Parsed[] {
  const out: Parsed[] = [];
  const open = /<(button|a|select)\b([^>]*\sdata-i18n-title="[^"]+"[^>]*)>/g;
  for (let m; (m = open.exec(INDEX));) {
    const [, tag, attrs] = m;
    const end = INDEX.indexOf(`</${tag}>`, open.lastIndex);
    const inner = INDEX.slice(open.lastIndex, end);
    const attr = (name: string) => new RegExp(`(?:^|\\s)${name}(?:=|\\s|$)`).test(attrs);
    out.push({
      tag, attrs, inner, id: /\sid="([^"]+)"/.exec(attrs)?.[1] ?? /\sclass="([^"]+)"/.exec(attrs)![1],
      hasAttribute: attr,
      querySelector: (selector: string) => {
        expect(selector).toBe('[data-i18n]');
        return /\sdata-i18n="/.test(inner) ? {} : null;
      },
    });
  }
  return out;
}
const words = (el: Parsed) => [/\sdata-i18n="([^"]+)"/.exec(el.attrs)?.[1], ...[...el.inner.matchAll(/\sdata-i18n="([^"]+)"/g)].map((m) => m[1])].filter(Boolean) as string[];

describe('accessible names of the titled controls (AF-5, M-LAUNCH-089)', () => {
  const all = titled();

  it('finds the 17 titled elements of index.html', () => {
    expect(all).toHaveLength(17);
  });

  it('no element that shows a word takes its name from its tooltip', () => {
    const shown = all.filter((el) => words(el).length > 0).map((el) => el.id);
    expect(shown).toEqual(['btn-work', 'btn-about', 'btn-camera-plan', 'btn-cinematic', 'btn-setup', 'btn-live', 'btn-abort', 'btn-jump']);
    for (const el of all.filter((x) => words(x).length > 0)) {
      expect(namedByTitle(el), el.id).toBe(false);
      // a name of its own, where one is given, is the word it shows
      const own = /\sdata-i18n-aria-label="([^"]+)"/.exec(el.attrs)?.[1];
      if (own) expect(words(el), el.id).toContain(own);
    }
  });

  it('the icon-only elements, and only they, are named by their tooltip', () => {
    expect(all.filter((el) => namedByTitle(el)).map((el) => el.id))
      .toEqual(['brand', 'btn-frames', 'btn-glow', 'btn-fullscreen', 'btn-prev', 'btn-play', 'btn-skip', 'warp-select']);
  });

  it('no element is left without a name, in any language', () => {
    for (const el of all.filter((x) => !namedByTitle(x))) {
      const own = /\sdata-i18n-aria-label="([^"]+)"/.exec(el.attrs)?.[1];
      const keys = own ? [own] : words(el);
      expect(keys.length, el.id).toBeGreaterThan(0);
      for (const dict of [en, ru, th] as Record<string, string>[]) for (const k of keys) expect(dict[k]?.trim(), `${el.id}: ${k}`).toBeTruthy();
    }
  });

  it('a word the layout can hide names its button through aria-labelledby, as #btn-jump does', () => {
    // .setup-toggle's word is display: none at 1180 px and narrower (src/style.css), where the button would have no name
    for (const id of ['btn-setup', 'btn-jump']) {
      const el = all.find((x) => x.id === id)!;
      const ref = /\saria-labelledby="([^"]+)"/.exec(el.attrs)?.[1];
      expect(ref, id).toBeTruthy();
      expect(new RegExp(`id="${ref}"[^>]*data-i18n="`).test(el.inner), `${id}: ${ref} is its word`).toBe(true);
    }
  });
});
