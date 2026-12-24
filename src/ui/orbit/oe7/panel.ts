import { runOrbitTool } from '../../../orbit/oe-tools-job';
import type { Carried, UncertaintyRequest } from '../../../orbit/oe-uncertainty';
import { HOURS } from '../../../orbit/oe-uncertainty-data';
import { ballisticFromDecayRate } from '../../../orbit/ballistic';
import { ECSS_LEVELS } from '../../../astro/base/activity';
import { text as numerical } from '../oe1/text';
import { text as sky } from '../oe2/text';
import { setsOf, text } from './text';
import { RATIOS, WINDOWS, enough, ratioNear, requestOf } from './request';
import { uncertaintyTitle } from './title';
import { COLORS, distance, plot } from './plot';
import styles from './panel.css?inline';

type Host = Pick<typeof import('../dom'), 'button' | 'el'>
  & Pick<typeof import('../../../i18n'), 't' | 'getLang'>;
type Reading = {
  elements: UncertaintyRequest['el'];
  jd: number;
  table: UncertaintyRequest['table'];
  name: string;
  source: string;
  age: string;
  teme: import('../../../astro/base/frames').State | null;
  /** The app's estimate by orbit class at a Julian date: one standard deviation, m. */
  estimate: (jd: number) => { radial: number; along: number; cross: number };
  /** The object's element sets: several when a history was read from a file. */
  sets: UncertaintyRequest['el'][];
};

export function mount(root: HTMLElement, first: Reading, capture: () => Reading, closed: AbortSignal, host: Host) {
  const { t, getLang, button, el } = host;
  const w = text[getLang()], n = numerical[getLang()], shared = sky[getLang()];
  const title = el('h2', '', uncertaintyTitle[getLang()]);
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
  let reading = first;
  controls.append(el('h3', '', w.first));
  const origin = select(w.source, [
    w.typed, `${w.history} · ${setsOf(first.sets.length, w)} · ${w.soon}`, `${w.message} · ${w.soon}`, `${w.fit} · ${w.soon}`,
  ], 0, 'origin');
  origin.input.options[1].text = enough(first.sets) ? `${w.history} · ${setsOf(first.sets.length, w)}` : `${w.history} · ${w.none}`;
  [1, 2, 3].forEach(i => { origin.input.options[i].disabled = i > 1 || !enough(first.sets); });
  controls.append(origin.label);
  const window = select(w.window, WINDOWS.map(d => d === null ? w.every : d + ' ' + w.days), 3, 'window');
  const fromHistory = el('div', 'from-history');
  fromHistory.append(window.label, el('p', 'hint', w.historyNote));
  const fromTyped = el('div', 'from-typed');
  const historical = () => origin.input.selectedIndex === 1;
  function number(label: string, name: string) {
    const box = el('label', '', label);
    const input = el('input', name);
    input.type = 'number';
    input.min = '0';
    input.step = 'any';
    input.inputMode = 'decimal';
    box.append(input);
    return { label: box, input };
  }
  const sigma = w.axes.map((axis, i) => number(axis + ' (m)', 'sigma' + i));
  const growth = number(w.growth, 'growth');
  const grid = el('div', 'grid');
  grid.append(...sigma.map(s => s.label), growth.label);
  fromTyped.append(grid, el('p', 'hint', w.typedNote));
  controls.append(fromTyped, fromHistory);
  const show = () => { fromTyped.hidden = historical(); fromHistory.hidden = !historical(); };
  origin.input.addEventListener('change', show);
  show();
  const old = el('p', 'hint old', w.old);
  fromTyped.append(old);
  const epochOf = (s: Reading['elements']) => s.jdEpoch + s.jdEpochFrac;
  function defaults() {
    const e = reading.estimate(epochOf(reading.elements));
    old.hidden = Math.abs(reading.jd - epochOf(reading.elements)) < 2;
    [e.radial, e.along, e.cross].forEach((m, i) => { sigma[i].input.value = String(Math.round(m)); });
    growth.input.value = '1500';
  }
  defaults();

  controls.append(el('h3', '', n.forces));
  const span = select(n.span, HOURS.map(h => h + ' h'), 1, 'span');
  const gravity = select(n.gravity, [n.central, 'J₂', 'J₂ + J₃ + J₄', 'EGM2008 · 20 × 20'], 3, 'gravity');
  controls.append(span.label, gravity.label);
  function toggle(key: 'sun' | 'moon' | 'light' | 'drag') {
    const label = el('label', 'toggle', n[key]);
    const input = el('input', key);
    input.type = 'checkbox';
    input.checked = true;
    label.append(input);
    controls.append(label);
    return input;
  }
  const sun = toggle('sun'), moon = toggle('moon'), radiation = toggle('light'), drag = toggle('drag');
  const assumptions = el('details');
  // the object's newest set tells its own drag, in the air the job flies through
  const newest = first.sets.reduce((p, q) => (epochOf(q) > epochOf(p) ? q : p), first.elements);
  const own = ballisticFromDecayRate(newest, ECSS_LEVELS.moderate);
  const ratio = select(n.ratio, [...RATIOS], ratioNear(own), 'ratio');
  assumptions.append(el('summary', '', n.body), ratio.label);
  if (own !== null) assumptions.append(el('p', 'hint', w.ownDrag));
  controls.append(assumptions);

  const go = el('button', 'go', w.run);
  go.type = 'submit';
  const progress = el('progress');
  progress.max = 100;
  progress.setAttribute('aria-label', n.busy);
  const status = el('div', 'status');
  status.setAttribute('role', 'status');
  form.append(go, progress, status);
  const output = el('article');
  // Only packaged labels are interpolated. The source and object name may be user-supplied.
  output.innerHTML = `<section>
    <div class="spread"><h3>${w.result}</h3><strong class="elapsed"></strong></div>
    <div class="info"></div>
    <div class="cards">${w.axes.map((axis, i) => `<div style="--c:${COLORS[i]}"><span>${axis}</span><b></b></div>`).join('')}</div>
    <div class="chart" aria-hidden="true"></div>
    <input type="range" min="0" step="1" aria-label="${w.scrub}">
    <div class="spread caption"><time></time><span class="cadence"></span></div>
    <p class="long" role="status" hidden>${w.long}</p>
    <p class="notice">${w.note}</p>
  </section>
  <section>
    <table><thead><tr><th>${w.axis}</th><th>${w.curved}</th><th>${w.linear}</th><th>${w.table}</th></tr></thead>
    <tbody>${w.axes.map(axis => `<tr><th scope="row">${axis}</th><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
    <dl><dt>${w.inward}</dt><dd class="inward"></dd><dt>${w.size}</dt><dd class="size"></dd></dl>
    <div class="history" hidden><h3>${w.historyTitle}</h3>
      <dl><dt>${w.used}</dt><dd class="used"></dd><dt>${w.left}</dt><dd class="left"></dd>
      <dt>${w.spread}</dt><dd class="spread0"></dd><dt>${w.offset}</dt><dd class="offset"></dd></dl>
      <p class="notice">${w.historyLimits}</p></div>
    <div class="provenance"></div>
  </section>`;
  const point = output.querySelector('input')!;
  let active: AbortController | undefined;
  let result: Carried | undefined, started = epochOf(first.elements), estimate = first.estimate;
  const redraw = () => { if (result) plot(output, result, seconds => estimate(started + seconds / 86400), w); };
  const chart = output.querySelector<HTMLElement>('.chart')!;
  const observer = new ResizeObserver(redraw);
  closed.addEventListener('abort', () => { observer.disconnect(); active?.abort(); }, { once: true });

  function clear(message: string) {
    observer.disconnect();
    active?.abort();
    active = undefined;
    result = undefined;
    output.hidden = true;
    chart.replaceChildren();
    chart.onpointerdown = point.oninput = null;
    progress.hidden = true;
    controls.disabled = go.disabled = !reading.teme;
    go.textContent = w.run;
    go.classList.remove('stop');
    // the same words again would be read out again at every key pressed
    const words = reading.teme ? message : shared.unavailable;
    if (status.textContent !== words) status.textContent = words;
  }

  async function run(scroll: boolean) {
    clear(n.busy);
    const { elements, name, age, teme } = reading;
    // a history starts at its newest set, which need not be the one picked in Sky
    const from = historical() ? [reading.source.split(' · ')[0], t('sky.f.epoch') + ' ' + new Date((epochOf(newest) - 2440587.5) * 86400e3).toISOString()]
      : [reading.source, t('sky.f.age') + ' ' + age];
    source.textContent = [name, '#' + elements.satnum, ...from].join(' · ');
    if (!teme || closed.aborted) return;
    const input = requestOf(reading, {
      span: span.input.selectedIndex, gravity: gravity.input.selectedIndex, ratio: ratio.input.selectedIndex, window: window.input.selectedIndex,
      sun: sun.checked, moon: moon.checked, radiation: radiation.checked, drag: drag.checked,
      history: historical(), typed: [...sigma, growth].map(x => x.input.valueAsNumber),
    });
    if (!input) return clear(w.bad);
    active = new AbortController();
    const { signal } = active;
    go.textContent = n.stop;
    go.classList.add('stop');
    controls.disabled = true;
    progress.value = 0;
    progress.hidden = false;
    try {
      const carried = await runOrbitTool(input, signal, fraction => { progress.value = Math.floor(fraction * 100); });
      if (signal.aborted || closed.aborted) return;
      active = undefined;
      clear('');
      const { history: used, down } = carried;
      if (down !== undefined) {
        const within = HOURS.filter(h => h * 3600 < down).pop();
        return clear(w.down.replace('{ratio}', ratio.input.value).replace('{h}', (down / 3600).toFixed(down < 36000 ? 1 : 0))
          + (within ? ' ' + w.shorter.replace('{h}', String(within)) : ''));
      }
      if (used && !carried.rows.length) return clear(w.few.replace('{n}', setsOf(used.used, w)));
      result = carried;
      // The app's estimate beside the result is the one for a set as old as the arc is long, whichever source started it.
      started = epochOf(reading.elements);
      const block = output.querySelector<HTMLElement>('.history')!;
      block.hidden = !used;
      if (used) {
        const three = (values: number[]) => values.map((m, i) => w.axes[i] + ' ' + distance(Math.abs(m))).join(' · ');
        const reasons = ([['window', w.outside], ['epoch', w.repeated], ['sgp4', w.refused], ['object', w.other]] as const)
          .filter(([why]) => used.left[why]).map(([why, label]) => used.left[why] + ' ' + label);
        block.querySelector('.used')!.textContent = `${setsOf(used.used, w)} · ${used.days.toFixed(1)} ${w.days}`;
        block.querySelector('.left')!.textContent = reasons.length ? reasons.join(' · ') : '0';
        block.querySelector('.spread0')!.textContent = three(used.sigmas);
        block.querySelector('.offset')!.textContent = three(used.mean);
      }
      estimate = reading.estimate;
      const { interval, rows, quality } = result;
      point.max = String(rows.length - 1);
      point.value = point.max;
      output.querySelector('.info')!.textContent = name + ' · ' + n.start + ' ' + rows[0].utc.replace('T', ' ') + ' UTC';
      output.querySelector('.cadence')!.textContent = n.every + ' ' + interval + ' s · ' + rows.length + ' ' + n.samples;
      output.querySelector('.provenance')!.textContent = w.from + ' ' + (used ? w.history : w.typed) + ' · ' + shared[quality] + ' · DOP853 · ' + w.runs
        + (input.radiation || input.drag ? ' · ' + n.assume + ' A/m = ' + ratio.input.value + ' m²/kg' : '');
      output.hidden = false;
      observer.observe(chart);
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
  // While typing, not at 'change': that comes as Run is pressed, and the old result going then moves the button from under the press.
  controls.oninput = () => clear(n.changed);
  const refresh = button('watch-btn', shared.refresh, () => { reading = capture(); defaults(); void run(false); });
  // With several sets on hand the history is what the owner asked this tool to start from.
  if (enough(first.sets)) { origin.input.selectedIndex = 1; show(); }
  layout.append(form, output);
  root.replaceChildren(el('style', '', styles), title, el('p', 'lead', w.lead), source, refresh, layout);
  void run(false);
}
