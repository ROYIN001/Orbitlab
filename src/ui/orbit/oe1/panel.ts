import { filesTitle } from '../oe3/title';
import { runOrbitTool } from '../../../orbit/oe-tools-job';
import type { History, PropagationRequest } from '../../../orbit/oe-propagation';
import { text as sky } from '../oe2/text';
import { text } from './text';
import { plot } from './plot';
import styles from './panel.css?inline';

type Host = Pick<typeof import('../dom'), 'button' | 'el'>
  & Pick<typeof import('../../../i18n'), 't' | 'getLang'>;
type Reading = {
  remember: (value?: import('../../../orbit/oe-exchange').Trajectory) => void;
  openFiles: () => void;
  elements: PropagationRequest['el'];
  jd: number;
  table: PropagationRequest['table'];
  name: string;
  source: string;
  age: string;
  model: string;
  teme: import('../../../astro/base/frames').State | null;
};

export function mount(root: HTMLElement, first: Reading, capture: () => Reading, closed: AbortSignal, host: Host) {
  const { t, getLang, button, el } = host;
  const w = text[getLang()], shared = sky[getLang()];
  const title = el('h2', '', t('sky.numerical.title'));
  const source = el('p', 'oe-source');
  const layout = el('div', 'layout');
  const form = el('form');
  const controls = el('fieldset');
  form.append(controls);
  function select(key: 'span' | 'precision' | 'gravity' | 'ratio', options: string[], initial: number) {
    const label = el('label', '', w[key]);
    const input = el('select', key);
    for (const option of options) input.add(new Option(option));
    input.selectedIndex = initial;
    label.append(input);
    return { label, input };
  }
  const span = select('span', ['1.5 h', '6 h', '24 h', '72 h', '168 h'], 1);
  const precision = select('precision', ['10⁻⁹', '10⁻¹¹', '10⁻¹³'], 2);
  const gravity = select('gravity', [w.central, 'J₂', 'J₂ + J₃ + J₄', 'EGM2008 · 20 × 20'], 3);
  const row = el('div', 'row');
  row.append(span.label, precision.label);
  controls.append(row, gravity.label, el('h3', '', w.forces));
  function toggle(key: 'sun' | 'moon' | 'light' | 'drag') {
    const label = el('label', 'toggle', w[key]);
    const input = el('input', key);
    input.type = 'checkbox';
    input.checked = true;
    label.append(input);
    controls.append(label);
    return input;
  }
  const sun = toggle('sun'), moon = toggle('moon'), radiation = toggle('light'), drag = toggle('drag');
  const assumptions = el('details');
  const ratio = select('ratio', ['0.005', '0.010', '0.020', '0.050'], 1);
  assumptions.append(el('summary', '', w.body), ratio.label, el('p', '', w.model));
  controls.append(assumptions);

  const go = el('button', 'go', w.run);
  go.type = 'submit';
  const progress = el('progress');
  progress.max = 100;
  progress.setAttribute('aria-label', w.busy);
  const status = el('div', 'status');
  status.setAttribute('role', 'status');
  form.append(go, progress, status);
  const output = el('article');
  // Only packaged labels are interpolated. The source and object name may be user-supplied.
  output.innerHTML = `<section>
    <div class="spread"><h3>${w.separation}</h3><strong class="elapsed"></strong></div>
    <div class="info"></div>
    <div class="cards">
      <button type="button" aria-pressed="true"><span>Cowell − Kepler</span><b></b></button>
      <button type="button" aria-pressed="false"><span>Cowell − ${first.model}</span><b></b></button>
    </div>
    <div class="chart" aria-hidden="true"></div>
    <input type="range" min="0" step="1" aria-label="${w.scrub}">
    <div class="spread caption"><time></time><span class="cadence"></span></div>
    <p class="notice">${w.note}</p>
  </section>
  <section><div class="spread"><h3>${w.states}</h3><small>GCRF</small></div>
    <table><thead><tr><th>${w.axis}</th><th>Cowell</th><th>Kepler</th><th>${first.model}</th></tr></thead>
    <tbody></tbody></table>
    <div class="provenance"></div>
  </section>`;
  const point = output.querySelector('input')!;
  const cards = output.querySelectorAll('button');
  let active: AbortController | undefined;
  let reading = first, result: History | undefined, series = 0;
  const redraw = () => { if (result) plot(output, result, series); };
  cards.forEach((card, index) => {
    card.onclick = () => {
      series = index;
      cards.forEach((b, i) => b.setAttribute('aria-pressed', String(i === series)));
      redraw();
    };
  });
  const chart = output.querySelector<HTMLElement>('.chart')!;
  const observer = new ResizeObserver(redraw);
  closed.addEventListener('abort', () => { observer.disconnect(); active?.abort(); }, { once: true });

  function clear(message: string) {
    observer.disconnect();
    active?.abort();
    active = undefined;
    result = undefined;
    reading.remember();
    output.hidden = true;
    chart.replaceChildren();
    chart.onpointerdown = point.oninput = null;
    progress.hidden = true;
    controls.disabled = go.disabled = !reading.teme;
    go.textContent = w.run;
    go.classList.remove('stop');
    status.textContent = reading.teme ? message : shared.unavailable;
  }

  async function run(scroll: boolean) {
    clear(w.busy);
    const { jd, elements, table, name, age, teme } = reading;
    source.textContent = [name, '#' + elements.satnum, reading.source, t('sky.f.age') + ' ' + age].join(' · ');
    if (!teme || closed.aborted) return;
    active = new AbortController();
    const { signal } = active;
    const input: PropagationRequest = {
      kind: 'numerical', jd, el: elements, table, hours: parseFloat(span.input.value),
      degree: [0, 2, 4, 20][gravity.input.selectedIndex],
      tolerance: [1e-9, 1e-11, 1e-13][precision.input.selectedIndex],
      sun: sun.checked, moon: moon.checked, radiation: radiation.checked, drag: drag.checked,
      ratio: Number(ratio.input.value),
    };
    go.textContent = w.stop;
    go.classList.add('stop');
    controls.disabled = true;
    progress.value = 0;
    progress.hidden = false;
    try {
      const history = await runOrbitTool(input, signal, fraction => { progress.value = Math.floor(fraction * 100); });
      if (signal.aborted || closed.aborted) return;
      active = undefined;
      clear('');
      result = history;
      const { table: _table, ...settings } = input;
      reading.remember({ input: settings, history });
      const { interval, steps, rows, quality } = result;
      point.max = String(rows.length - 1);
      point.value = point.max;
      output.querySelector('.info')!.textContent = name + ' · ' + w.start + ' ' + rows[0].utc.replace('T', ' ') + ' UTC';
      output.querySelector('.cadence')!.textContent = w.every + ' ' + interval + ' s · ' + rows.length + ' ' + w.samples;
      output.querySelector('.provenance')!.textContent = shared[quality] + ' · DOP853 · ' + steps + ' ' + w.steps
        + (input.radiation || input.drag ? ' · ' + w.assume + ' A/m = ' + ratio.input.value + ' m²/kg' : '');
      output.hidden = false;
      // A new observation gives us the first layout as well as future
      // resizes. Avoid forcing layout and drawing the full graph twice.
      observer.observe(chart);
      if (scroll && matchMedia('(max-width:780px)').matches) output.scrollIntoView({ block: 'start' });
    } catch {
      if (!signal.aborted && !closed.aborted) clear(w.failed);
    }
  }

  form.onsubmit = e => {
    e.preventDefault();
    if (active) clear(w.stopped);
    else void run(true);
  };
  controls.onchange = () => clear(w.changed);
  const refresh = button('watch-btn', shared.refresh, () => { reading = capture(); void run(false); });
  output.append(button('pg-files', filesTitle[getLang()], first.openFiles));
  layout.append(form, output);
  root.replaceChildren(el('style', '', styles), title, source, refresh, layout);
  void run(false);
}
