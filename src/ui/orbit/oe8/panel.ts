import { runOrbitTool } from '../../../orbit/oe-tools-job';
import type { DetermineRequest, Determination, ExampleRequest } from '../../../orbit/oe-determine';
import { text as numerical } from '../oe1/text';
import { text as sky } from '../oe2/text';
import { text } from './text';
import { determineTitle } from './title';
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
type Done = Extract<Determination, { status: 'done' }>;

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
const KIND_COLORS: Record<string, string> = { azel: '#87e8cb', range: '#ffbd79', range2: '#ffbd79', rate: '#9fb7ff', rate2: '#9fb7ff', pos: '#e7a6ff' };

/** The words for a fit's end: usable, usable with tiny last steps, not settled, or not an orbit. */
export function verdictOf(d: Done): { key: 'ok' | 'small' | 'unsettled' | 'notOrbit' | 'model' | 'few' | 'input'; tone: '' | 'weak' | 'bad' } {
  if (d.why === 'model' || d.why === 'few' || d.why === 'input') return { key: d.why, tone: 'bad' };
  if (!(Math.max(...d.sigmas.slice(0, 3)) <= 1e5)) return { key: 'notOrbit', tone: 'bad' };
  if (d.why === 'converged' || d.why === 'floor') return { key: 'ok', tone: '' };
  if ((d.why === 'stalled' || d.why === 'steps') && d.size <= 0.1) return { key: 'small', tone: '' };
  return { key: 'unsettled', tone: 'weak' };
}

export function distance(m: number) {
  if (!Number.isFinite(m)) return '–';
  if (m >= 1e6) return (m / 1000).toFixed(0) + ' km';
  if (m >= 1000) return (m / 1000).toPrecision(4) + ' km';
  return m.toPrecision(m >= 100 ? 4 : 3) + ' m';
}
const speedOf = (v: number) => !Number.isFinite(v) ? '–' : v >= 1 ? v.toPrecision(3) + ' m/s' : (v * 1000).toPrecision(3) + ' mm/s';

/** The residuals over their sigmas against hours from the first observation, with the ±3 band. */
function scatter(root: HTMLElement, d: Done) {
  const width = Math.max(300, Math.round(root.clientWidth) || 640), height = 220, left = 40, right = width - 12, top = 10, bottom = height - 28;
  const hours = Math.max(d.span / 3600, 1e-3), limit = 5;
  const x = (t: number) => left + (right - left) * t / 3600 / hours;
  const y = (v: number) => top + (bottom - top) * (limit - Math.max(-limit, Math.min(limit, v))) / (2 * limit);
  const ticks = [-3, 0, 3].map(v => `<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#47596b' : '#6b7f93'}" stroke-dasharray="${v ? '4 4' : ''}"/>`
    + `<text x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${v > 0 ? '+' : ''}${v}</text>`).join('');
  const steps = 4, xs = Array.from({ length: steps + 1 }, (_, i) => hours * i / steps)
    .map(h => `<text x="${x(h * 3600)}" y="${height - 8}" text-anchor="${h === 0 ? 'start' : h === hours ? 'end' : 'middle'}">${hours < 1 ? (h * 60).toFixed(0) + ' min' : (h < 10 ? h.toFixed(1) : h.toFixed(0)) + ' h'}</text>`).join('');
  const dots = d.residuals.flatMap(r => r.values.map(v =>
    `<circle cx="${x(r.t).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${Math.abs(v) > limit ? 3.5 : 2.2}" fill="${KIND_COLORS[r.kind] ?? '#ccc'}"${Math.abs(v) > 3 ? ' stroke="#ff8f8f"' : ''}/>`)).join('');
  const band = `<rect x="${left}" y="${y(3)}" width="${right - left}" height="${y(-3) - y(3)}" fill="#1d3142" opacity="0.55"/>`;
  root.innerHTML = `<svg viewBox="0 0 ${width} ${height}" font-size="11" fill="#9fb0c2" role="img">${band}${ticks}${xs}${dots}</svg>`;
}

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
  sigma.type = 'number'; sigma.min = '0'; sigma.step = 'any'; sigma.inputMode = 'decimal'; sigma.value = '100';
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
  const apparent = check(w.apparent, 'apparent', false);
  const example = el('details', 'example');
  const site = select(w.exampleSite, SITES.map(s => `${s.name} (${s.lat}°, ${s.lon}°)`), 0, 'site');
  const kinds = el('div', 'kinds');
  const angle = check(w.angles, 'k-azel', true), range = check(w.range, 'k-range', false), rate = check(w.rate, 'k-rate', false);
  kinds.append(angle.label, range.label, rate.label);
  const write = button('watch-btn', w.example, () => void makeExample());
  example.append(el('summary', '', w.example), site.label, el('p', 'hint', w.exampleKinds), kinds, write, el('p', 'hint', w.exampleNote));
  fromTable.append(el('p', 'hint', w.tableNote), area, apparent.label, example);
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
    <div class="info"></div>
    <h3>${w.sigmaTitle}</h3>
    <div class="cards">${w.axes.map((axis, i) => `<div style="--c:${['#87e8cb', '#ffbd79', '#9fb7ff'][i]}"><span>${axis}</span><b></b></div>`).join('')}</div>
    <dl><dt>${w.velocity}</dt><dd class="speeds"></dd><dt>${w.moved}</dt><dd class="moved"></dd></dl>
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
  closed.addEventListener('abort', () => { active?.abort(); }, { once: true });

  const forces = () => ({
    el: reading.elements, jd: reading.jd, table: reading.table, degree: DEGREES[gravity.input.selectedIndex],
    sun: sun.checked, moon: moon.checked, radiation: radiation.checked, drag: drag.checked, ratio: Number(RATIOS[ratio.input.selectedIndex]),
  });

  function clear(message: string) {
    active?.abort();
    active = undefined;
    output.hidden = true;
    progress.hidden = true;
    controls.disabled = go.disabled = !reading.teme;
    go.textContent = w.run;
    go.classList.remove('stop');
    status.textContent = reading.teme ? message : shared.unavailable;
  }

  async function makeExample() {
    clear(n.busy);
    const chosen = [angle.input.checked && 'azel', range.input.checked && 'range', rate.input.checked && 'rate'].filter(Boolean) as string[];
    if (!chosen.length) return clear(w.reasons.kind);
    const request: ExampleRequest = { kind: 'observations', ...forces(), site: { ...SITES[site.input.selectedIndex] }, kinds: chosen, hours: 24, apparent: apparent.input.checked, seed: 1 };
    active = new AbortController();
    progress.hidden = false;
    try {
      const reply = await runOrbitTool(request, active.signal);
      if (closed.aborted) return;
      active = undefined;
      area.value = reply.text;
      clear(n.changed);
    } catch { if (!closed.aborted) clear(n.failed); }
  }

  async function run(scroll: boolean) {
    clear(n.busy);
    const { elements, name, age, teme } = reading;
    source.textContent = [name, '#' + elements.satnum, reading.source, t('sky.f.age') + ' ' + age].join(' · ');
    if (!teme || closed.aborted) return;
    const chosen: DetermineRequest['source'] = tabular() ? { kind: 'table', text: area.value, apparent: apparent.input.checked }
      : { kind: 'set', hours: SPANS[span.input.selectedIndex], every: EVERY[every.input.selectedIndex], sigma: sigma.valueAsNumber };
    if (chosen.kind === 'set' && !(chosen.sigma > 0)) return clear(w.reasons.values);
    if (chosen.kind === 'table' && !chosen.text.trim()) return clear(w.empty);
    const input: DetermineRequest = { kind: 'determine', ...forces(), source: chosen };
    active = new AbortController();
    const { signal } = active;
    go.textContent = n.stop;
    go.classList.add('stop');
    controls.disabled = true;
    progress.hidden = false;
    const began = performance.now();
    try {
      const d = await runOrbitTool(input, signal);
      if (signal.aborted || closed.aborted) return;
      active = undefined;
      if (d.status === 'parse') {
        return clear(d.reason === 'empty' ? w.empty : d.reason === 'sgp4' ? w.sgp4 : w.parse.replace('{line}', String(d.line)) + ': ' + (w.reasons[d.reason] ?? d.reason));
      }
      clear('');
      const verdict = verdictOf(d);
      const box = output.querySelector<HTMLElement>('.verdict')!;
      const onePass = d.sites === 1 && d.span < 1800;
      box.className = 'verdict ' + (onePass && !verdict.tone ? 'weak' : verdict.tone);
      box.textContent = w[verdict.key];
      output.querySelector<HTMLElement>('.one-pass')!.hidden = !onePass;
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
      output.querySelector('.steps')!.textContent = d.steps + ' (' + d.why + ')';
      output.querySelector('.runs')!.textContent = String(d.flights);
      output.querySelector('.provenance')!.textContent = (tabular() ? w.fromTable : w.fromSet) + ' · DOP853 · ' + gravity.input.value
        + (input.radiation || input.drag ? ' · ' + n.assume + ' A/m = ' + ratio.input.value + ' m²/kg' : '');
      output.hidden = false;
      scatter(output.querySelector<HTMLElement>('.chart')!, d);
      if (scroll && matchMedia('(max-width:780px)').matches) output.scrollIntoView({ block: 'start' });
    } catch {
      if (!signal.aborted && !closed.aborted) clear(n.failed);
    }
  }

  form.onsubmit = e => {
    e.preventDefault();
    if (active) clear(n.stopped);
    else void run(true);
  };
  controls.onchange = () => { if (!active) clear(n.changed); };
  const refresh = button('watch-btn', shared.refresh, () => { reading = capture(); void run(false); });
  layout.append(form, output);
  root.replaceChildren(el('style', '', styles), title, el('p', 'lead', w.lead), source, refresh, layout);
  void run(false);
}
