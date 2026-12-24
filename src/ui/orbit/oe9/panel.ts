/** OE-9's lifetime from a history (docs/development/plan/S20-3B-OE9.md, §12), loaded on demand: the object's own sets or pasted ones, the answer as a window, and the chart. */
import { runOrbitTool } from '../../../orbit/oe-tools-job';
import { readElementFile } from '../../../orbit/omm';
import type { SunSides } from '../../../orbit/drag-history';
import type { HistoryLife } from '../../../orbit/oe-history-life';
import type { ElementSet } from '../../../orbit/tle';
import { text as numerical } from '../oe1/text';
import { text, type Problem } from './text';
import { historyLifeTitle } from './title';
import { COLORS, chart as draw } from './plot';
import styles from './panel.css?inline';

type Host = Pick<typeof import('../dom'), 'el'> & Pick<typeof import('../../../i18n'), 't' | 'getLang'>;
type Reading = {
  elements: ElementSet; sets: ElementSet[]; jd: number; name: string; source: string;
  suns: () => Promise<{ sun: SunSides; note: string }>;
};
/** What was pasted for each object, while the page is open: closing the window does not lose it. */
const kept = new Map<string | number, string>();
const YEARS = [1, 5, 10, 25] as const;
const jdOf = (ms: number) => ms / 86400e3 + 2440587.5;

export function mount(root: HTMLElement, reading: Reading, _capture: () => Reading, closed: AbortSignal, host: Host) {
  const { t, getLang, el } = host;
  // the real day, not the scene's clock: the answer is a date to come or one gone by
  const today = jdOf(Date.now());
  const lang = getLang(), w = text[lang], n = numerical[lang];
  const num = (v: number, digits = 0) => v.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const day = (jd: number, o: Intl.DateTimeFormatOptions) => new Date((jd - 2440587.5) * 86400e3).toLocaleDateString(lang, { timeZone: 'UTC', ...o });
  const monthOf = (jd: number) => day(jd, { year: 'numeric', month: 'short' });
  const fullDay = (jd: number) => day(jd, { year: 'numeric', month: 'long', day: 'numeric' });
  /** To the day under a year away, else to the month: more would say more than is known. */
  const dateOf = (days: number, from: number) => (days < 365 ? fullDay(from + days) : day(from + days, { year: 'numeric', month: 'long' }));
  const spanOf = (days: number) => days < 1 ? w.underDay : days < 60 ? t('life.days', { n: num(days, days < 10 ? 1 : 0) }) : days < 730 ? t('life.months', { n: num(days / 30.44, 1) }) : t('life.years', { n: num(days / 365.25, 1) });
  // a whole number of years, in the language's own plural
  const yearsOf = (y: number) => new Intl.NumberFormat(lang, { style: 'unit', unit: 'year', unitDisplay: 'long' }).format(y);

  const source = el('p', 'oe-source');
  const about = (s: ElementSet, name: string, from: string) => { source.textContent = [name, '#' + s.satnum, from].filter(Boolean).join(' · '); };
  const origins = reading.source.split(' · ')[0];
  const form = el('form'), controls = el('fieldset');
  form.noValidate = true;
  form.append(controls);
  const select = (label: string, name: string) => {
    const box = el('label', '', label), input = el('select', name);
    box.append(input);
    return { label: box, input };
  };
  const origin = select(w.source, 'origin');
  origin.input.add(new Option(w.fromFile.replace('{n}', String(reading.sets.length))));
  origin.input.add(new Option(w.fromPaste));
  const single = reading.sets.length < 2;
  origin.input.options[0].disabled = single;
  origin.input.selectedIndex = single ? 1 : 0;
  const paste = el('div', 'from-paste');
  const area = el('textarea', 'history-text');
  area.spellcheck = false; area.wrap = 'off';
  area.setAttribute('aria-label', w.fromPaste);
  area.placeholder = '1 25544U 98067A   26…\n2 25544  51.6…';
  const dropped = el('p', 'hint dropped');
  dropped.hidden = true;
  const object = select(w.object, 'object');
  object.label.hidden = true;
  const several = el('p', 'hint', w.objectNote);
  several.hidden = true;
  paste.append(el('p', 'hint', w.pasteNote), area, dropped, several, object.label);
  const horizon = select(w.horizon, 'horizon');
  for (const y of YEARS) horizon.input.add(new Option(yearsOf(y)));
  horizon.input.selectedIndex = 3;
  const only = el('p', 'hint', w.one);
  only.hidden = !single;
  controls.append(el('h3', '', w.history), origin.label, only, paste, horizon.label);
  const pasted = () => origin.input.selectedIndex === 1;
  const show = () => { paste.hidden = !pasted(); };
  show();

  /** The pasted sets by object, and the choice between objects when there are several. */
  let groups = new Map<number, ElementSet[]>();
  function read() {
    groups = new Map();
    // lines quoted from a mail or a page are often set in; an element set's own begin at the first column
    const { sets: all, rejected } = readElementFile(area.value.replace(/^[ \t]+/gm, ''));
    for (const s of all) {
      const of = groups.get(s.satnum);
      if (of) of.push(s); else groups.set(s.satnum, [s]);
    }
    dropped.hidden = !all.length || !rejected.length;
    dropped.textContent = w.dropped.replace('{n}', num(rejected.length));
    const before = object.input.value;
    object.input.replaceChildren(...[...groups].map(([id, sets]) =>
      new Option(`${sets[0].name ? sets[0].name + ' ' : ''}#${id} · ${w.sets.replace('{n}', String(sets.length))}`, String(id))));
    if (groups.has(Number(before))) object.input.value = before;
    object.label.hidden = several.hidden = groups.size < 2;
  }
  // an object without a catalogue number yet goes by its designator or its name
  const { satnum, intldesg, name: called } = reading.elements, id = satnum || intldesg || called || '';
  area.addEventListener('input', () => { kept.set(id, area.value); read(); });
  area.value = kept.get(id) ?? '';
  if (area.value) read();

  const go = el('button', 'go', w.run);
  go.type = 'submit';
  const progress = el('progress');
  progress.max = 1;
  progress.setAttribute('aria-label', n.busy);
  const status = el('div', 'status');
  status.setAttribute('role', 'status');
  form.append(go, progress, status);

  const output = el('article');
  // Only packaged labels are interpolated. Names may be user-supplied and go in by textContent.
  output.innerHTML = `<section>
    <h3>${w.result}</h3>
    <p class="verdict" role="status"></p>
    <p class="hint advice"></p>
    <div class="cards">${(['early', 'expected', 'late'] as const).map(k => `<div style="--c:${k === 'expected' ? COLORS.window : COLORS.fall}"><span>${w[k]}</span><b></b><small></small></div>`).join('')}</div>
    <h3>${w.chart}</h3>
    <div class="legend">${([['sets', w.kSets], ['fit', w.kFit], ['fall', w.kFall], ['window', w.kWindow]] as const).map(([k, s]) => `<span class="k-${k}"><i style="background:${COLORS[k]}"></i>${s}</span>`).join('')}</div>
    <div class="chart"></div>
    <p class="notice window-note">${w.windowNote} ${w.limits}</p>
  </section>
  <section>
    <dl><dt>${w.drag}</dt><dd class="b"></dd><dt>${w.sigma}</dt><dd class="sigma"></dd><dt>${w.fall}</dt><dd class="fall"></dd><dt>${w.used}</dt><dd class="used"></dd><dt>${w.span}</dt><dd class="covered"></dd><dt>${w.latest}</dt><dd class="latest"></dd></dl>
    <div class="provenance"></div>
  </section>`;
  const find = <E extends HTMLElement>(q: string) => output.querySelector<E>(q)!;
  const box = find('.chart');
  let shown: { d: HistoryLife; days: number } | undefined, drawn = -1, active: AbortController | undefined;
  const redraw = () => {
    if (!shown || box.clientWidth === drawn) return;
    drawn = box.clientWidth;
    draw(box, shown.d, shown.days, today, w, { day: jd => day(jd, { month: 'short', day: 'numeric' }), month: monthOf, year: jd => day(jd, { year: 'numeric' }).replace(/\D+/g, '') });
    box.firstElementChild!.setAttribute('aria-label', w.chart);
  };
  const observer = new ResizeObserver(redraw);
  closed.addEventListener('abort', () => { observer.disconnect(); active?.abort(); }, { once: true });

  function clear(message: string) {
    observer.disconnect();
    active?.abort();
    active = undefined; shown = undefined; drawn = -1;
    box.replaceChildren();
    output.hidden = progress.hidden = true;
    controls.disabled = false;
    go.textContent = w.run;
    go.classList.remove('stop');
    // the same words again would be read out again at every key pressed
    if (status.textContent !== message) status.textContent = message;
  }

  function render(d: HistoryLife, days: number, sets: ElementSet[], sunNote: string) {
    const { drag, life, from } = d;
    const verdict = find('.verdict'), advice = find('.advice');
    // what the answer speaks of: the expected end, or the last day looked at when there is none before it
    const past = from + (life?.expected ?? days) < today, horizonDay = fullDay(from + days);
    verdict.className = 'verdict' + (drag.ok ? past ? ' weak' : '' : ' bad');
    verdict.textContent = !drag.ok ? w.refused + ': ' + w.why[drag.reason]
      : life!.expected === null ? (past ? w.staysPast : w.stays).replace('{date}', horizonDay)
      : (past ? w.downPast : w.down).replace('{date}', dateOf(life!.expected, from));
    advice.textContent = drag.ok ? '' : w.hint[drag.reason] ?? '';
    for (const q of ['.cards', '.window-note', '.k-fit', '.k-fall', '.k-window']) find(q).hidden = !drag.ok;
    if (life) output.querySelectorAll('.cards div').forEach((card, i) => {
      const v = [life.early, life.expected, life.late][i];
      card.querySelector('b')!.textContent = v === null ? w.beyond.replace('{date}', horizonDay) : dateOf(v, from);
      card.querySelector('small')!.textContent = v === null ? '' : w.after.replace('{span}', spanOf(v));
    });
    const ps = d.points, end = ps[ps.length - 1];
    find('.b').textContent = drag.ok ? `${num(drag.b, 4)} ${w.m2kg}` : '–';
    find('.sigma').textContent = drag.ok ? num(drag.sigma * 100, 1) + ' %' : '–';
    find('.fall').textContent = `${((end.h - ps[0].h) / 1000).toLocaleString(lang, { signDisplay: 'exceptZero', maximumFractionDigits: 2, minimumFractionDigits: 2 })} ${w.km}`;
    find('.used').textContent = `${ps.length} / ${sets.length}`;
    find('.covered').textContent = `${fullDay(ps[0].t)} – ${fullDay(end.t)}`;
    find('.latest').textContent = `${fullDay(from)} · ${num(end.h / 1000, 1)} ${w.km}`;
    find('.provenance').textContent = sunNote + ' · NRLMSISE-00';
    output.hidden = false;
    shown = { d, days };
    redraw();
    observer.observe(box);
  }

  async function run(scroll: boolean) {
    clear(n.busy);
    const refuse = (why: Problem) => clear(w.why[why]);
    const sets = pasted() ? groups.get(Number(object.input.value)) : reading.sets;
    if (!sets?.length) return refuse(area.value.trim() ? 'unread' : 'empty');
    if (pasted()) about(sets[0], sets[0].name ?? '', w.fromPaste); else about(reading.elements, reading.name, origins);
    const days = YEARS[horizon.input.selectedIndex] * 365.25;
    active = new AbortController();
    const { signal } = active;
    go.textContent = n.stop;
    go.classList.add('stop');
    controls.disabled = true;
    progress.hidden = false;
    progress.value = 0;
    try {
      const suns = await reading.suns().catch(() => null);
      if (signal.aborted || closed.aborted) return;
      if (!suns) return refuse('noSun');
      const { sun, note } = suns;
      const d = await runOrbitTool({ kind: 'history-life', sets, sun, horizonDays: days }, signal, f => { progress.value = f; });
      if (signal.aborted || closed.aborted) return;
      active = undefined;
      clear('');
      render(d, days, sets, note);
      if (scroll && matchMedia('(max-width:780px)').matches) output.scrollIntoView({ block: 'start' });
    } catch { if (!signal.aborted && !closed.aborted) clear(n.failed); }
  }

  form.onsubmit = e => {
    e.preventDefault();
    if (active) clear(n.stopped); else void run(true);
  };
  // While typing, not at 'change': that comes as Run is pressed, and the old result going then moves the button from under the press.
  controls.oninput = () => { show(); if (!active) clear(shown || status.textContent ? n.changed : ''); };
  const layout = el('div', 'layout');
  layout.append(form, output);
  root.replaceChildren(el('style', '', styles), el('h2', '', historyLifeTitle[lang]), el('p', 'lead', w.lead), source, layout);
  about(reading.elements, reading.name, origins);
  if (single) clear('');
  else void run(false);
}
