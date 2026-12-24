import { runOrbitTool } from '../../../orbit/oe-tools-job';
import type { DetermineRequest, ExampleRequest } from '../../../orbit/oe-determine';
import { text as numerical } from '../oe1/text';
import { text as sky } from '../oe2/text';
import { text } from './text';
import { determineTitle } from './title';
import { dragUntold, exact, misfit, onePass, shownTone, titleOf, unknowns } from './verdict';
import { answers, idOf, usable } from './answer';
import { KIND_COLORS, distance, scatter, speedOf } from './plot';
import { REFUSED_ENDS, type Reason } from '../../../orbit/oe-determine-data';
import styles from './panel.css?inline';

type Host = Pick<typeof import('../dom'), 'button' | 'el'>
  & Pick<typeof import('../../../i18n'), 't' | 'getLang'>;
type Reading = {
  elements: DetermineRequest['el'];
  jd: number;
  table: DetermineRequest['table'];
  name: string;
  source: string;
  age: string;
  teme: import('../../../astro/base/frames').State | null;
};

const DEGREES = [0, 2, 4, 20] as const;
const RATIOS = ['0.005', '0.010', '0.020', '0.050'] as const;
const SPANS = [6, 24, 72] as const;
const EVERY = [5, 10, 30] as const;
/** Example sites: name, latitude, longitude (degrees), height (m). */
const SITES = [
  { name: 'Bangkok', lat: 13.736, lon: 100.523, height: 10 },
  { name: 'ChiangMai', lat: 18.79, lon: 98.98, height: 310 },
  { name: 'Quito', lat: -0.2, lon: -78.5, height: 2850 },
] as const;
/** How long a table is fitted before the panel says what to look at, ms: a day's forty rows take about ten seconds. */
const SLOW = 30_000;
/** A table, with the switch that says how its elevations were measured. */
type Table = { text: string; apparent: boolean };
/** Each object's table as it was left, the tables that examples took the place of and the last example, while the page is open: closing the window loses none. */
const kept = new Map<string | number, Table & { before: Table[]; written: string }>();
export function mount(root: HTMLElement, first: Reading, capture: () => Reading, closed: AbortSignal, host: Host) {
  const { t, getLang, button, el } = host;
  const w = text[getLang()], n = numerical[getLang()], shared = sky[getLang()];
  const title = el('h2', '', determineTitle[getLang()]);
  const source = el('p', 'oe-source');
  const layout = el('div', 'layout');
  const form = el('form');
  form.noValidate = true;
  const controls = el('fieldset');
  form.append(controls);
  function select(label: string, options: string[], initial: number, name: string) {
    const box = el('label', '', label);
    const input = el('select', name);
    for (const option of options) input.add(new Option(option));
    input.selectedIndex = initial;
    box.append(input);
    return { label: box, input };
  }
  function check(label: string, name: string, on: boolean) {
    const box = el('label', 'toggle', label);
    const input = el('input', name);
    input.type = 'checkbox';
    input.checked = on;
    box.append(input);
    return { label: box, input };
  }
  let reading = first;
  controls.append(el('h3', '', w.data));
  const origin = select(w.source, [w.fromSet, w.fromTable], 0, 'origin');
  controls.append(origin.label);
  const fromSet = el('div', 'from-set');
  const span = select(w.span, SPANS.map(h => h + ' h'), 0, 'span');
  const every = select(w.every, EVERY.map(m => m + ' ' + w.minutes), 1, 'every');
  const sigmaBox = el('label', '', w.sigma);
  const sigma = el('input', 'sigma');
  sigma.type = 'number'; sigma.min = '0'; sigma.step = 'any'; sigma.inputMode = 'decimal'; sigma.value = '1000';
  sigmaBox.append(sigma);
  const grid = el('div', 'grid');
  grid.append(span.label, every.label);
  fromSet.append(grid, sigmaBox, el('p', 'hint', w.setNote));
  const fromTable = el('div', 'from-table');
  const area = el('textarea', 'observations');
  area.spellcheck = false;
  area.wrap = 'off';
  area.setAttribute('aria-label', w.fromTable);
  area.placeholder = 'site Bangkok 13.736 100.523 10\n2026-12-18T01:02:00Z Bangkok azel 123.4 25.6 0.006 0.006';
  // an object without a catalogue number yet goes by its designator or its name
  const id = idOf(first.elements);
  const left = kept.get(id) ?? { text: '', apparent: false, before: [], written: '' };
  kept.set(id, left);
  const apparent = check(w.apparent, 'apparent', left.apparent);
  area.value = left.text;
  area.addEventListener('input', () => { left.text = area.value; });
  apparent.input.addEventListener('input', () => { left.apparent = apparent.input.checked; });
  const put = (table: Table) => { area.value = left.text = table.text; apparent.input.checked = left.apparent = table.apparent; };
  /** The table shown is never one of those to go back to, or a press of the button would change nothing. */
  const drop = (table: Table) => { left.before = left.before.filter(b => b.text !== table.text || b.apparent !== table.apparent); };
  // An example takes the place of what was typed; this button goes back through the tables, and the one it takes away comes round last.
  const undo = button('watch-btn undo', w.undo, () => {
    const now = { text: left.text, apparent: left.apparent };
    drop(now);
    const back = left.before.pop();
    if (back) {
      put(back);
      if (now.text.trim()) left.before.unshift(now);
    }
    undo.hidden = !left.before.length;
    clear(n.changed);
  });
  undo.hidden = !left.before.length;
  const example = el('details', 'example');
  const site = select(w.exampleSite, SITES.map(s => `${s.name} (${s.lat}°, ${s.lon}°)`), 0, 'site');
  const kinds = el('div', 'kinds');
  const angle = check(w.angles, 'k-azel', true), range = check(w.range, 'k-range', true), rate = check(w.rate, 'k-rate', false);
  kinds.append(angle.label, range.label, rate.label);
  const write = button('watch-btn', w.example, () => void makeExample());
  example.append(el('summary', '', w.example), site.label, el('p', 'hint', w.exampleKinds), kinds, write, el('p', 'hint', w.exampleNote));
  fromTable.append(el('p', 'hint', w.tableNote), area, undo, apparent.label, example);
  controls.append(fromSet, fromTable);
  const tabular = () => origin.input.selectedIndex === 1;
  const show = () => { fromSet.hidden = tabular(); fromTable.hidden = !tabular(); };
  origin.input.addEventListener('change', show);
  show();

  controls.append(el('h3', '', n.forces));
  const gravity = select(n.gravity, [n.central, 'J₂', 'J₂ + J₃ + J₄', 'EGM2008 · 20 × 20'], 3, 'gravity');
  controls.append(gravity.label);
  const toggle = (key: 'sun' | 'moon' | 'light' | 'drag') => { const c = check(n[key], key, true); controls.append(c.label); return c.input; };
  const sun = toggle('sun'), moon = toggle('moon'), radiation = toggle('light'), drag = toggle('drag');
  const fitDrag = check(w.fitDrag, 'fit-drag', false), dragNote = el('p', 'hint', w.fitDragNote);
  // Without drag in the flight there is none to look for.
  const offer = () => { fitDrag.input.disabled = !drag.checked; dragNote.hidden = !(drag.checked && fitDrag.input.checked); };
  drag.addEventListener('input', offer);
  fitDrag.input.addEventListener('input', offer);
  offer();
  controls.append(fitDrag.label, dragNote);
  const assumptions = el('details');
  const ratio = select(n.ratio, [...RATIOS], 1, 'ratio');
  assumptions.append(el('summary', '', n.body), ratio.label);
  controls.append(assumptions);

  const go = el('button', 'go', w.run);
  go.type = 'submit';
  const progress = el('progress');
  progress.setAttribute('aria-label', n.busy);
  const status = el('div', 'status');
  status.setAttribute('role', 'status');
  form.append(go, progress, status);
  const output = el('article');
  // Only packaged labels are interpolated. Names and table text may be user-supplied and go in by textContent.
  output.innerHTML = `<section>
    <div class="spread"><h3>${w.result}</h3><strong class="elapsed"></strong></div>
    <p class="verdict" role="status"></p>
    <p class="long one-pass" hidden>${w.onePass}</p>
    <p class="long misfit" hidden>${w.misfit}</p>
    <p class="long odd" hidden></p>
    <p class="long exact" hidden></p>
    <p class="long untold" hidden>${w.dragUntold}</p>
    <div class="info"></div>
    <h3>${w.sigmaTitle}</h3>
    <div class="cards">${w.axes.map((axis, i) => `<div style="--c:${['#87e8cb', '#ffbd79', '#9fb7ff'][i]}"><span>${axis}</span><b></b></div>`).join('')}</div>
    <dl><dt>${w.velocity}</dt><dd class="speeds"></dd><dt>${w.moved}</dt><dd class="moved"></dd><dt class="of-drag">${w.drag}</dt><dd class="of-drag drag-found"></dd></dl>
    <p class="hint handed" hidden>${w.handed}</p>
    <h3>${w.residuals}</h3>
    <div class="legend"></div>
    <div class="chart"></div>
    <dl><dt>${w.rms}</dt><dd class="rms"></dd></dl>
    <p class="hint">${w.rmsNote}</p>
  </section>
  <section>
    <h3>${w.state}</h3>
    <table class="state"><thead><tr><th></th><th>x</th><th>y</th><th>z</th></tr></thead>
    <tbody><tr><th scope="row">${w.position}</th><td></td><td></td><td></td></tr><tr><th scope="row">${w.speed}</th><td></td><td></td><td></td></tr></tbody></table>
    <dl><dt>${w.counts}</dt><dd class="counts"></dd><dt>${w.steps}</dt><dd class="steps"></dd><dt>${w.runs}</dt><dd class="runs"></dd></dl>
    <p class="notice">${w.note}</p>
    <div class="provenance"></div>
  </section>`;
  let active: AbortController | undefined;
  // The plot is drawn to its box's width, and again when that width changes.
  const chart = output.querySelector<HTMLElement>('.chart')!;
  let result: Parameters<typeof scatter>[1] | undefined, drawn = -1;
  const redraw = () => {
    if (!result || chart.clientWidth === drawn) return;
    drawn = chart.clientWidth;
    scatter(chart, result, w.residuals);
  };
  const observer = new ResizeObserver(redraw);
  closed.addEventListener('abort', () => { observer.disconnect(); active?.abort(); }, { once: true });

  const forces = () => ({
    el: reading.elements, jd: reading.jd, table: reading.table, degree: DEGREES[gravity.input.selectedIndex],
    sun: sun.checked, moon: moon.checked, radiation: radiation.checked, drag: drag.checked, ratio: Number(RATIOS[ratio.input.selectedIndex]),
  });

  function clear(message: string) {
    observer.disconnect();
    active?.abort();
    active = undefined;
    result = undefined;
    drawn = -1;
    chart.replaceChildren();
    output.hidden = true;
    progress.hidden = true;
    controls.disabled = go.disabled = !reading.teme;
    go.textContent = w.run;
    go.classList.remove('stop');
    // the same words again would be read out again at every key pressed
    const words = reading.teme ? message : shared.unavailable;
    if (status.textContent !== words) status.textContent = words;
  }

  async function makeExample() {
    clear(n.busy);
    const chosen = [angle.input.checked && 'azel', range.input.checked && 'range', rate.input.checked && 'rate'].filter(Boolean) as string[];
    if (!chosen.length) return clear(w.reasons.kind);
    const request: ExampleRequest = { kind: 'observations', ...forces(), site: { ...SITES[site.input.selectedIndex] }, kinds: chosen, hours: 24, apparent: apparent.input.checked, seed: 1 };
    active = new AbortController();
    const { signal } = active;
    progress.hidden = false;
    try {
      const reply = await runOrbitTool(request, signal);
      if (signal.aborted || closed.aborted) return;
      active = undefined;
      // an observation begins with its time
      if (!/^\d/m.test(reply.text)) return clear(w.unseen);
      drop(left);
      if (left.text.trim() && left.text !== left.written) left.before.push({ text: left.text, apparent: left.apparent });
      put({ text: left.written = reply.text, apparent: request.apparent });
      drop(left);
      undo.hidden = !left.before.length;
      clear(n.changed);
    } catch { if (!signal.aborted && !closed.aborted) clear(w.failed + ' ' + w.again); }
  }

  async function run(scroll: boolean, opening = false) {
    clear(n.busy);
    const { elements, name, age, teme } = reading;
    source.textContent = [name, '#' + elements.satnum, reading.source, t('sky.f.age') + ' ' + age].join(' · ');
    if (!teme || closed.aborted) return;
    const chosen: DetermineRequest['source'] = tabular() ? { kind: 'table', text: area.value, apparent: apparent.input.checked }
      : { kind: 'set', hours: SPANS[span.input.selectedIndex], every: EVERY[every.input.selectedIndex], sigma: sigma.valueAsNumber };
    if (chosen.kind === 'set' && !(Number.isFinite(chosen.sigma) && chosen.sigma > 0)) return clear(w.reasons.values);
    if (chosen.kind === 'table' && !chosen.text.trim()) return clear(w.reasons.empty);
    const input: DetermineRequest = { kind: 'determine', ...forces(), fitDrag: drag.checked && fitDrag.input.checked, carry: true, source: chosen };
    active = new AbortController();
    const { signal } = active;
    go.textContent = n.stop;
    go.classList.add('stop');
    controls.disabled = true;
    progress.hidden = false;
    const began = performance.now();
    // Dates far from the element set's send the fit wandering for minutes: the words come while it runs, with Stop beside them.
    const slow = tabular() ? setTimeout(() => { status.textContent = w.slow + ' ' + w.dates; }, SLOW) : undefined;
    try {
      const d = await runOrbitTool(input, signal);
      if (signal.aborted || closed.aborted) return;
      active = undefined;
      if (d.status === 'parse') {
        const reason = w.reasons[d.reason as Reason];
        return clear(d.line ? w.parse.replace('{line}', String(d.line)) + ': ' + reason : reason);
      }
      // The run made on opening the window does not take the place of an answer the person asked for.
      const answer = usable(d);
      // A run without a usable answer leaves the last usable one: OE-7 names it by its instant.
      if (answer && (!opening || !answers.has(id))) answers.set(id, answer);
      // The rules are verdict.ts's: one pass or a misfit makes a usable answer's tone weak.
      const heading = titleOf(d), odd = misfit(d) && d.odd !== undefined ? d.residuals[d.odd] : undefined;
      // An end without an answer has no figures to show.
      if ((REFUSED_ENDS as readonly string[]).includes(d.why)) return clear(w[heading].replace('6', input.fitDrag ? '7' : '6'));
      clear('');
      const box = output.querySelector<HTMLElement>('.verdict')!;
      box.className = 'verdict ' + shownTone(d);
      box.textContent = w[heading];
      for (const [q, on] of [['.one-pass', onePass(d)], ['.misfit', misfit(d)], ['.odd', !!odd], ['.exact', exact(d)], ['.untold', dragUntold(d)], ['.handed', !!answer && answers.get(id) === answer]] as const) output.querySelector<HTMLElement>(q)!.hidden = !on;
      output.querySelector('.exact')!.textContent = w.exact.replace('6', String(unknowns(d)));
      const found = d.carry?.drag;
      output.querySelectorAll<HTMLElement>('.of-drag').forEach(e => { e.hidden = !found; });
      if (found) output.querySelector('.drag-found')!.textContent = `${found.b.toPrecision(3)} ± ${found.sigma.toPrecision(2)} m²/kg`;
      if (odd) output.querySelector('.odd')!.textContent = w.odd.replace('{row}', () => [odd.utc, odd.site, odd.kind].filter(Boolean).join(' '));
      output.querySelector('.elapsed')!.textContent = ((performance.now() - began) / 1000).toFixed(1) + ' s';
      output.querySelector('.info')!.textContent = name + ' · ' + d.epoch.replace('T', ' ').slice(0, 19) + ' UTC · ' + w.at;
      output.querySelectorAll('.cards b').forEach((b, i) => { b.textContent = distance(d.sigmas[i]); });
      output.querySelector('.speeds')!.textContent = d.sigmas.slice(3).map((v, i) => w.axes[i] + ' ' + speedOf(v)).join(' · ');
      output.querySelector('.moved')!.textContent = d.fromSet.map((m, i) => w.axes[i] + ' ' + (m < 0 ? '−' : '') + distance(Math.abs(m))).join(' · ');
      output.querySelector('.rms')!.textContent = d.rms.toFixed(2);
      const words: Record<string, string> = { azel: w.angles, range: w.range, range2: w.range + ' (2)', rate: w.rate, rate2: w.rate + ' (2)', pos: w.position.replace(/ \(.*\)/, '') };
      const legend = output.querySelector<HTMLElement>('.legend')!;
      legend.replaceChildren(...Object.keys(d.kinds).map(k => {
        const item = el('span', '', words[k] ?? k);
        const dot = el('i');
        dot.style.background = KIND_COLORS[k] ?? '#ccc';
        item.prepend(dot);
        return item;
      }));
      const cells = output.querySelectorAll('table.state td');
      [...d.r.map(x => (x / 1000).toFixed(3)), ...d.v.map(x => (x / 1000).toFixed(6))].forEach((s, i) => { cells[i].textContent = s; });
      output.querySelector('.counts')!.textContent = d.count + ' · ' + Object.entries(d.kinds).map(([k, c]) => (words[k] ?? k) + ' ' + c).join(' · ')
        + ' · ' + (d.span / 3600).toFixed(1) + ' h';
      output.querySelector('.steps')!.textContent = String(d.steps);
      output.querySelector('.runs')!.textContent = String(d.flights);
      output.querySelector('.provenance')!.textContent = (tabular() ? w.fromTable : w.fromSet) + ' · DOP853 · ' + gravity.input.value
        + (input.radiation || (input.drag && !input.fitDrag) ? ' · ' + n.assume + ' A/m = ' + ratio.input.value + ' m²/kg' : '');
      output.hidden = false;
      result = d;
      redraw();
      observer.observe(chart);
      if (scroll && matchMedia('(max-width:780px)').matches) output.scrollIntoView({ block: 'start' });
    } catch {
      if (!signal.aborted && !closed.aborted) clear(tabular() ? w.failed + ' ' + (performance.now() - began < SLOW ? w.again : w.dates) : n.failed);
    } finally { clearTimeout(slow); }
  }

  form.onsubmit = e => {
    e.preventDefault();
    if (active) clear(n.stopped);
    else void run(true);
  };
  // While typing, not at 'change': that comes as Run is pressed, and the old result going then moves the button from under the press.
  controls.oninput = () => { if (!active) clear(n.changed); };
  const refresh = button('watch-btn', shared.refresh, () => { reading = capture(); void run(false); });
  layout.append(form, output);
  root.replaceChildren(el('style', '', styles), title, el('p', 'lead', w.lead), source, refresh, layout);
  void run(false, true);
}
