/**
 * What the satellite journeys read of the Build section's satellite designer
 * and bench (satellite-marks, satellite-answers, satellite-units,
 * requirements-first-look), as a student finds it: a figure's mark by where it
 * stands and what it is called, a reason by the words that come up when the
 * mark is pressed, a number and its unit by the line they are on. The page's
 * own keys (`data-k`, `data-path`) say which box is which and nothing more, so
 * the journeys hold for any markup that does what they ask.
 */
import { readFileSync } from 'node:fs';

/** The satellites the designer starts from, in the picker's order. */
export const FLOWN = ['rtaf-napa2', 'gistda-theos2', 'thaicom8', 'sentinel2', 'goes16', 'galileo', 'smap'];
export const EXPLORE = '.bsat-grid:not([hidden])';
export const BENCH = '.bsb-grid:not([hidden])';

/** The two marks' full words, which the owner settled stay on the page. */
export const MARK = {
  en: { estimate: 'estimate', sourced: 'sourced' },
  ru: { estimate: 'оценка', sourced: 'источник' },
  th: { estimate: 'ค่าประมาณ', sourced: 'มีแหล่งอ้างอิง' },
};

/** A dictionary's texts by key, read from its source as af5-button-names reads it. */
export function dictionary(lang) {
  const src = readFileSync(new URL(`../../src/i18n/${lang}.ts`, import.meta.url), 'utf8');
  return Object.fromEntries([...src.matchAll(/^\s*'([^']+)':\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`),?\s*$/gm)]
    .map((m) => [m[1], (m[2] ?? m[3] ?? m[4]).replace(/\\(['"`\\])/g, '$1')]));
}

/** Runs in the page: `window.__sat`, what the journeys ask of it. */
export function install({ estimate, sourced }) {
  const squash = (s) => (s ?? '').replace(/[\u2060\u200b]/g, '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
  // checkVisibility: what a closed <details> holds has a box and is not shown
  const shown = (n) => n.getClientRects().length > 0 && n.checkVisibility({ visibilityProperty: true });
  /** the accessible name of a button, as far as these pages use it */
  const nameOf = (n) => {
    const by = n.getAttribute('aria-labelledby');
    if (by) return squash(by.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' '));
    return squash(n.getAttribute('aria-label') ?? n.textContent);
  };
  /** what a mark shows: its own text, or its style's */
  const signOf = (n) => squash([n.innerText, ...['::before', '::after'].map((p) => getComputedStyle(n, p).content).filter((c) => c && c !== 'none' && c !== 'normal'),
    n.querySelector('svg') ? '<svg>' : ''].join(' '));
  const MENUS = { mount: 'power.mount', regulation: 'power.regulation', payloadInEclipse: 'power.payloadInEclipse', mode: 'adcs.mode', station: 'comms.station' };
  const root = () => [...document.querySelectorAll('.bsat-grid:not([hidden]), .bsb-grid:not([hidden])')].find(shown);
  const pathOf = (box) => box.dataset.path ?? MENUS[box.dataset.k?.replace(/^s[xb]:/, '')] ?? null;
  /** the figures on screen that have a mark: the number boxes and the menus (the design's name has a path too, and is no figure) */
  const boxes = (at = root()) => [...at.querySelectorAll('input[data-path]:not([data-path="name"]), select[data-k]')].filter((n) => pathOf(n) && shown(n));
  /** a figure's mark: the button called an estimate or sourced (or the student's, or the requirements') that stands with this box and no other */
  const markOf = (box) => {
    for (let at = box.parentElement; at && at !== document.body; at = at.parentElement) {
      if (boxes(at).length !== 1) return null;
      const own = at.querySelector(`button[data-origin="${pathOf(box)}"], [data-origin="${pathOf(box)}"] button`);
      if (own) return own;
      const named = [...at.querySelectorAll('button')].filter((b) => shown(b) && (nameOf(b).includes(estimate) || nameOf(b).includes(sourced)) && !/\d/.test(b.innerText));
      if (named.length) return named[0];
    }
    return null;
  };
  /** the field's own name, without its mark's words */
  const labelOf = (box) => {
    const label = box.labels?.[0]?.querySelector('.bx-field-name') ?? box.labels?.[0];
    const copy = label?.cloneNode(true);
    copy?.querySelectorAll('button, em, input, select, .bx-unit').forEach((n) => n.remove());
    return squash(copy?.textContent ?? box.getAttribute('aria-label'));
  };
  const groupOf = (box) => box.closest('.bsat-card, .bsb-inputs');
  const kindOf = (mark) => (mark ? (nameOf(mark).includes(estimate) ? 'estimate' : nameOf(mark).includes(sourced) ? 'sourced' : 'other') : 'none');
  /** the text nodes a reader sees, with where each stands */
  const texts = (at = root()) => {
    const out = [], w = document.createTreeWalker(at, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, text = squash(n.data);
      if (!text || !n.parentElement || n.parentElement.closest('option, script, style') || !n.parentElement.checkVisibility({ visibilityProperty: true })) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const rect = [...r.getClientRects()].filter((q) => q.width > 0);
      if (rect.length) out.push({ node: n, text, top: Math.min(...rect.map((q) => q.top)), bottom: Math.max(...rect.map((q) => q.bottom)) });
    }
    return out;
  };
  // "Fly it" goes on looking through the fleet and fills its box when it is done: no press brought that
  const still = () => texts().filter((x) => !x.node.parentElement.closest('.bsat-fly'));
  let before = new Map();
  const api = {
    squash, shown, nameOf, signOf, root, texts, labelOf,
    /** every figure on screen and its mark */
    marks: () => boxes().map((box) => {
      const m = markOf(box), r = m?.getBoundingClientRect(), line = groupOf(box);
      return {
        path: pathOf(box), key: box.dataset.k, number: box.tagName === 'INPUT', label: labelOf(box), kind: kindOf(m), found: !!m,
        name: m ? nameOf(m) : '', sign: m ? signOf(m) : '', width: r?.width ?? 0, height: r?.height ?? 0,
        inLabel: !!m?.closest('label'), tab: m ? m.tabIndex >= 0 && !m.disabled : false, expanded: m?.getAttribute('aria-expanded') ?? null,
        group: line ? [...document.querySelectorAll('.bsat-card, .bsb-inputs')].indexOf(line) : -1,
      };
    }),
    /** put a tag on a figure's mark for the next press (a redraw takes it off again); whether there is one */
    tag: (path) => {
      document.querySelectorAll('[data-test-mark]').forEach((n) => n.removeAttribute('data-test-mark'));
      const m = markOf(boxes().find((b) => pathOf(b) === path));
      m?.setAttribute('data-test-mark', '');
      return !!m;
    },
    /** the groups' lines, by group: buttons that count, "estimates N of M" */
    lines: () => [...new Set(boxes().map(groupOf))].map((g) => ({
      group: [...document.querySelectorAll('.bsat-card, .bsb-inputs')].indexOf(g),
      lines: [...g.querySelectorAll('button')].filter((b) => shown(b) && squash(b.innerText).toLowerCase().includes(estimate.toLowerCase()) && (squash(b.innerText).match(/\d+/g) ?? []).length >= 2)
        .map((b) => ({ text: squash(b.innerText), counts: squash(b.innerText).match(/\d+/g).slice(0, 2).map(Number), expanded: b.getAttribute('aria-expanded'), top: b.getBoundingClientRect().top })),
      first: Math.min(...boxes(g).map((b) => b.getBoundingClientRect().top)),
    })),
    tagLine: (group) => {
      document.querySelectorAll('[data-test-mark]').forEach((n) => n.removeAttribute('data-test-mark'));
      const b = [...document.querySelectorAll('.bsat-card, .bsb-inputs')][group];
      const line = [...b.querySelectorAll('button')].find((n) => shown(n) && squash(n.innerText).toLowerCase().includes(estimate.toLowerCase()) && (squash(n.innerText).match(/\d+/g) ?? []).length >= 2);
      line?.setAttribute('data-test-mark', '');
      return !!line;
    },
    /** what is on screen now, to be compared with `since` */
    remember: () => { before = new Map(); for (const { text } of still()) before.set(text, (before.get(text) ?? 0) + 1); },
    /** what has come on screen since: its words, where they stand, and the links among them */
    since: () => {
      const left = new Map(before), fresh = [];
      for (const x of still()) { const n = left.get(x.text) ?? 0; if (n) left.set(x.text, n - 1); else fresh.push(x); }
      const links = [...new Set(fresh.map((x) => x.node.parentElement.closest('a[href]')).filter(Boolean))];
      return {
        text: fresh.map((x) => x.text).join(' '), parts: fresh.map((x) => x.text), top: fresh.length ? Math.min(...fresh.map((x) => x.top)) : null,
        links: links.map((a) => ({ href: a.href, target: a.target, rel: a.rel, text: squash(a.textContent) })),
        bare: fresh.filter((x) => /https?:\/\//.test(x.text) && !x.node.parentElement.closest('a[href]')).map((x) => x.text.slice(0, 120)),
      };
    },
    box: (path) => { const b = boxes().find((x) => pathOf(x) === path), r = b?.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null; },
    /** a glance row by its label: what stands in it, its sign included */
    row: (label) => { const r = [...root().querySelectorAll('.bsat-summary .bx-sum')].find((x) => squash(x.textContent).includes(label)); return r ? [r, ...r.querySelectorAll('*')].map(signOf).join(' ') : null; },
    /** which figure's mark has the keyboard */
    onMark: () => { const a = document.activeElement; return boxes().map((b) => [pathOf(b), markOf(b)]).find(([, m]) => m === a)?.[0] ?? null; },
    /**
     * Numbers that stand on another line than the unit after them, and unit words cut in two: the digits' last and
     * the unit's first and last letters must be on one line.
     */
    parted: (units) => {
      const found = [], esc = (u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // whatever joiners the page puts inside a unit ("ม./\u2060วินาที"), it is still that unit
      const loose = (u) => [...u].map(esc).join('\\u2060?');
      const unit = new RegExp(`(\\d)([\\s\\u00a0\\u202f\\u2060]*)(${[...units].sort((x, y) => y.length - x.length).map(loose).join('|')})(?![A-Za-zА-Яа-яё])`, 'gu');
      const w = document.createTreeWalker(root(), NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode, p = n.parentElement;
        if (!p || p.closest('option, select, script, style, svg') || !shown(p)) continue;
        const line = (i) => { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getClientRects()[0]; return q ? q.top + q.height / 2 : null; };
        for (const m of n.data.matchAll(unit)) {
          const a = line(m.index), b = line(m.index + m[0].length - m[3].length), c = line(m.index + m[0].length - 1);
          if ([a, b, c].some((v) => v === null)) continue;
          const tall = parseFloat(getComputedStyle(p).fontSize) * 0.8;
          if (Math.abs(a - b) > tall || Math.abs(b - c) > tall) found.push(squash(n.data.slice(Math.max(0, m.index - 14), m.index + m[0].length)));
        }
      }
      return found;
    },
  };
  window.__sat = api;
}

/** Install the tools in the page the journey has open, for the language it is in. */
export const satTools = (app, lang) => app.page.evaluate(install, MARK[lang]);

/** Another satellite on Explore's desk (no question: the design there is as it came). */
export async function pick(t, app, id) {
  await app.page.selectOption(`${EXPLORE} [data-k="sx:template"]`, id);
  const ok = await t.until(async () => (await app.page.inputValue(`${EXPLORE} [data-k="sx:template"]`)) === id && !(await app.page.$(`${EXPLORE} .bsat-glance.stale`)), { timeoutMs: 20_000 });
  return t.check(ok, `${id} did not come on the desk`);
}

/** The designer (`explore`) or the bench (`engineer`) with the satellite on it. */
export async function toLevel(t, app, level) {
  const { page } = app;
  await page.evaluate((l) => { location.hash = `#/build/${l}`; }, level);
  const at = level === 'explore' ? `${EXPLORE} .bsat-summary` : `${BENCH} .bsb-svg [data-part="bus"]`;
  const craft = page.locator('[data-k="craft:satellite"]:visible');
  await t.until(async () => (await page.$(at)) !== null || (await craft.count()) > 0, { timeoutMs: 30_000 });
  if (!(await page.$(at)) && await craft.count()) await craft.first().click();
  return t.check(await page.waitForSelector(at, { timeout: 60_000 }).then(() => true, () => false), `the satellite ${level === 'explore' ? 'designer' : 'bench'} did not open`);
}
