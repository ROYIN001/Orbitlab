/**
 * Where the satellite builder's numbers come from, on screen (Principle 4;
 * S20 Phase 5, the owner's "go on mending"): the mark beside a field's name,
 * ≈ for an estimate, ✓ for a sourced figure and ↦ for one the requirements
 * page set or this page works out from the height, a button that opens the reason under the boxes; and at the head
 * of each group of boxes one line that counts them, with their words, and
 * opens the reasons of them all. A number the student changed says so in a
 * word.
 *
 * A reason is the reader's own language first (`sat.why.*`), then the
 * source's text as it is, in English, with its addresses as links. The marks
 * are changed in place as the design changes (`refreshOrigins`), so the
 * keyboard stays on the one it is on and an open reason stays open.
 */
import { t } from '../../i18n';
import { fieldOrigin, type FieldOrigin } from '../../design/satellite-model';
import type { EstimateKind, SatelliteDesign } from '../../design/satellite-spec';
import { button, el } from '../orbit/dom';
import { typeset } from './satellite-text';

const WORD_KEY: Readonly<Record<FieldOrigin['kind'], string>> = {
  sourced: 'build.sat.origin.sourced', estimate: 'build.stat.estimate', yours: 'build.sat.origin.yours', required: 'build.sat.origin.required',
  follows: 'build.sat.origin.follows',
};
/** The signs, and the order a group's reasons are listed in. */
const GLYPH = { estimate: '≈', required: '↦', follows: '↦', sourced: '✓' } as const;
const WHY_KEY: Readonly<Record<EstimateKind, string>> = {
  sister: 'sat.why.sister', rule: 'sat.why.rule', closes: 'sat.why.closes', workedOut: 'sat.why.workedOut',
  part: 'sat.why.part', receiver: 'sat.why.receiver', typical: 'sat.why.typical', chosen: 'sat.why.chosen', leftEmpty: 'sat.why.leftEmpty',
};

/** What each field's box says of itself now, for its mark's button and its group's line. */
const SAID = new WeakMap<HTMLElement, { name: string; origin: FieldOrigin }>();

/** A source's text cut into its words and its addresses, an address without the bracket or the stop that ends it. */
export function addressesOf(source: string): { text: string; url: boolean }[] {
  return source.split(/(https?:\/\/\S+?)(?=[),.;:]*(?:\s|$))/).map((text, k) => ({ text, url: k % 2 === 1 })).filter((p) => p.text);
}

/** An address as it is read: whose it is and which page, where the whole of it is long. The link itself is whole. */
function shortAddress(url: string): string {
  const s = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  if (s.length <= 40) return s;
  let page = s.slice(s.lastIndexOf('/') + 1);
  try { page = decodeURIComponent(page); } catch { /* not encoded text: as it is */ }
  return `${s.slice(0, s.indexOf('/'))}/…/${page.length > 32 ? `${page.slice(0, 30)}…` : page}`;
}

/** Why the figures `names` have the value they have: the word, the reason, and the source's own text. */
function reason(names: readonly string[], o: FieldOrigin): HTMLElement[] {
  const say = el('p', 'bsat-why-say');
  const name = el('strong');
  name.append(typeset(names.join(', ')));
  const why = o.kind === 'estimate' ? t(WHY_KEY[o.why]) : o.kind === 'required' ? t('build.sat.origin.required.why') : o.kind === 'follows' ? t('build.sat.origin.follows.why') : '';
  say.append(name, ` (${t(WORD_KEY[o.kind])})${why ? `: ${why}` : ''}`);
  if (!('source' in o) || !o.source) return [say];
  const from = el('p', 'bsat-why-source', `${t('build.sat.origin.evidence')} `);
  const text = el('span');
  text.lang = 'en';
  for (const part of addressesOf(o.source)) {
    if (!part.url) { text.append(typeset(part.text)); continue; }
    const a = el('a', undefined, `${shortAddress(part.text)} ↗`);
    a.href = part.text;
    a.target = '_blank';
    a.rel = 'noopener';
    text.append(a);
  }
  from.append(text);
  return [say, from];
}

const whyId = (field: HTMLElement): string => `${field.dataset.prefix}why:${field.dataset.origin}`;
const openedBy = (field: HTMLElement): HTMLElement | null => {
  const next = field.nextElementSibling;
  return next instanceof HTMLElement && next.id === whyId(field) ? next : null;
};

function toggleWhy(field: HTMLElement, mark: HTMLElement): void {
  const open = openedBy(field);
  mark.setAttribute('aria-expanded', String(!open));
  if (open) { open.remove(); mark.removeAttribute('aria-controls'); return; }
  const { name, origin } = SAID.get(field)!;
  const box = el('div', 'bsat-why');
  box.id = whyId(field);
  box.append(...reason([name], origin));
  field.after(box);
  mark.setAttribute('aria-controls', box.id);
}

/**
 * The mark in the head of `field` (a `.bsat-field` with its path), brought up
 * to the design. A mark that stays a button is the same button after, and its
 * open reason is written again when it is another.
 */
export function markField(field: HTMLElement, design: SatelliteDesign): void {
  const path = field.dataset.origin!, label = field.querySelector('label')!;
  const name = SAID.get(field)?.name ?? field.dataset.name!;
  const was = SAID.get(field)?.origin, origin = fieldOrigin(design, path);
  if (was && JSON.stringify(was) === JSON.stringify(origin)) return;
  SAID.set(field, { name, origin });
  let mark = field.querySelector<HTMLElement>('.bsat-origin');
  const pressable = origin.kind !== 'yours';
  if (!mark || (mark.tagName === 'BUTTON') !== pressable) {
    const next: HTMLElement = pressable ? button('', '', () => toggleWhy(field, next)) : el('em');
    if (pressable) {
      next.dataset.k = `${field.dataset.prefix}mark:${path}`;
      next.setAttribute('aria-expanded', 'false');
    }
    if (mark) mark.replaceWith(next);
    else label.after(next);
    mark = next;
  }
  const word = t(WORD_KEY[origin.kind]);
  mark.className = `bsat-origin bsat-origin-${origin.kind}`;
  mark.textContent = origin.kind === 'yours' ? word : GLYPH[origin.kind];
  if (pressable) {
    mark.title = word;
    mark.setAttribute('aria-label', t('build.sat.origin.open', { name, word }));
  }
  const open = openedBy(field);
  if (open && pressable) open.replaceChildren(...reason([name], origin));
  else open?.remove();
}

/** The reasons of a group's figures, those with one and the same reason together. */
function reasonsOf(fields: readonly HTMLElement[]): HTMLElement[] {
  const groups = new Map<string, { names: string[]; origin: FieldOrigin }>();
  for (const kind of Object.keys(GLYPH)) for (const f of fields) {
    const { name, origin } = SAID.get(f)!;
    if (origin.kind !== kind) continue;
    const key = JSON.stringify(origin), g = groups.get(key);
    if (g) g.names.push(name);
    else groups.set(key, { names: [name], origin });
  }
  return [...groups.values()].map(({ names, origin }) => {
    const li = el('li');
    li.append(...reason(names, origin));
    return li;
  });
}

/** The line at the head of a group of boxes: how many of its figures are estimates, how many are sourced, and where they come from, opened in place. */
function groupLine(grid: HTMLElement): void {
  const fields = [...grid.querySelectorAll<HTMLElement>('.bsat-field')].filter((f) => SAID.has(f));
  if (!fields.length) return;
  let box = grid.previousElementSibling as HTMLElement | null;
  if (!box?.classList.contains('bsat-origins')) {
    box = el('div', 'bsat-origins');
    const list = el('ul', 'bsat-origins-list');
    list.id = `${fields[0].dataset.prefix}origins:${fields[0].dataset.origin}`;
    list.hidden = true;
    const line = button('bsat-origins-line', '', () => {
      list.hidden = !list.hidden;
      line.setAttribute('aria-expanded', String(!list.hidden));
      if (!list.hidden) list.replaceChildren(...reasonsOf([...grid.querySelectorAll<HTMLElement>('.bsat-field')].filter((f) => SAID.has(f))));
    });
    line.dataset.k = list.id;
    line.setAttribute('aria-expanded', 'false');
    line.setAttribute('aria-controls', list.id);
    box.append(line, el('p', 'bsat-origins-none', t('build.sat.bench.allYours')), list);
    grid.before(box);
  }
  const said = JSON.stringify(fields.map((f) => SAID.get(f)));
  if (box.dataset.said === said) return;
  box.dataset.said = said;
  const count = (kind: FieldOrigin['kind']): number => fields.filter((f) => SAID.get(f)!.origin.kind === kind).length;
  const [line, none, list] = [...box.children] as HTMLElement[];
  const known = fields.length - count('yours');
  line.hidden = known === 0;
  none.hidden = known > 0;
  const part = (kind: keyof typeof GLYPH, text: string): (HTMLElement | string)[] => {
    const s = el('span', 'bsat-count'), g = el('span', `bsat-glyph bsat-glyph-${kind}`, GLYPH[kind]);
    g.setAttribute('aria-hidden', 'true');
    s.append(g, ` ${text}`);
    return [s, ' · '];
  };
  line.replaceChildren(...part('estimate', t('build.sat.origin.estimates', { n: count('estimate'), of: fields.length })),
    ...(count('sourced') ? part('sourced', t('build.sat.origin.sourcedCount', { n: count('sourced') })) : []),
    ...(count('required') ? part('required', t('build.sat.origin.requiredCount', { n: count('required') })) : []),
    ...(count('follows') ? part('follows', t('build.sat.origin.followsCount', { n: count('follows') })) : []),
    el('span', 'bsat-origins-from', t('build.sat.origin.whereFrom')));
  if (known === 0) { list.hidden = true; line.setAttribute('aria-expanded', 'false'); }
  else if (!list.hidden) list.replaceChildren(...reasonsOf(fields));
}

/** Every mark under `root`, and every group's line, brought up to the design. */
export function refreshOrigins(root: HTMLElement, design: SatelliteDesign): void {
  for (const field of root.querySelectorAll<HTMLElement>('.bsat-field[data-origin]')) markField(field, design);
  for (const grid of root.querySelectorAll<HTMLElement>('.bsat-fields')) groupLine(grid);
}
