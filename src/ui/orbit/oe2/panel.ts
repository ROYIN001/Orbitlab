import type { ViewRequest, ViewResult } from '../../../orbit/oe-tools';
import { FRAMES, runOrbitTool } from '../../../orbit/oe-tools-job';
import { text } from './text';
import styles from './panel.css?inline';

// Use the host's live language and DOM helpers. This also keeps a retry to a
// single module request without splitting Sky's dependencies at first load.
type Host = Pick<typeof import('../dom'), 'button' | 'el'>
  & Pick<typeof import('../../../i18n'), 't' | 'getLang'>;
type Reading = Omit<ViewRequest, 'kind' | 'teme'> & {
  teme: ViewRequest['teme'] | null;
  name: string;
  model: string;
  source: string;
  age: string;
};
type Words = (typeof text)[keyof typeof text];
type Frame = typeof FRAMES[number];
const rad = Math.PI / 180;
const fmt = (n: number, d: number) => n.toFixed(d).replace('-', '−');

/** Orthographic graticule centred near the subpoint. A change of viewing
 * frame affects only the vector table, never the point fixed to Earth. */
function globe(lat: number, lon: number, el: Host['el']) {
  const box = el('div', 'oe-globe');
  box.setAttribute('aria-hidden', 'true');
  const centre = lon + 25 * rad, tilt = lat * .75 + 10 * rad;
  function project(b: number, l: number) {
    const a = l - centre;
    const u = Math.cos(b) * Math.cos(a);
    return [
      180 + 132 * Math.cos(b) * Math.sin(a),
      166 - 132 * (Math.sin(b) * Math.cos(tilt) - u * Math.sin(tilt)),
      Math.sin(b) * Math.sin(tilt) + u * Math.cos(tilt),
    ];
  }
  function line(fixed: number, parallel: boolean) {
    let path = '', pen = false;
    const limit = parallel ? 180 : 90;
    for (let i = -limit; i <= limit; i += 2) {
      const [x, y, z] = parallel ? project(fixed, i * rad) : project(i * rad, fixed);
      if (z >= 0) path += (pen ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
      pen = z >= 0;
    }
    return path;
  }
  let grid = '';
  for (let a = -180; a < 180; a += 15) {
    grid += line(a * rad, false);
    if (Math.abs(a) < 90) grid += line(a * rad, true);
  }
  const [x, y] = project(lat, lon);
  // Only projected numeric coordinates go into SVG. Imported names use textContent.
  box.innerHTML = `<svg viewBox="0 0 360 332" fill="none">
    <defs><radialGradient id="oe-ocean" cx="30%" cy="26%" r="80%"><stop stop-color="#1b4356"/><stop offset="1" stop-color="#091828"/></radialGradient></defs>
    <circle cx="180" cy="166" r="141" stroke="#375371" stroke-dasharray="1 7" stroke-width="2"/>
    <circle cx="180" cy="166" r="132" stroke="#6b99b6" fill="url(#oe-ocean)"/>
    <path d="${grid}" stroke="#567b9b" stroke-width=".7" opacity=".54"/>
    <path d="${line(lat,true) + line(lon,false)}" stroke="#8be5cd" stroke-width="1.65"/>
    <g transform="translate(${x} ${y})" fill="#8be5cd"><circle r="13" opacity=".2"/><circle r="5.5" stroke="#101620" stroke-width="2"/></g>
    <g font-family="monospace" font-size="12" text-anchor="middle" fill="#a9b5c5"><text x="180" y="16">N</text><text x="180" y="327">S</text></g></svg>`;
  return box;
}

function readout({ el, button }: Host, view: ViewResult, words: Words, frame: Frame, select: (key: Frame) => void) {
  const grid = el('div', 'oe-grid');
  const clocks = el('section', 'oe-clocks');
  clocks.append(el('h3', '', words.times), el('p', '', words.timesub));
  ['UTC', 'UT1', 'TAI', 'TT'].forEach((scale, i) => {
    const stamp = view.clocks[i], offset = view.offsets[i];
    const clock = el('div', 'oe-clock');
    const label = el('div');
    const decimals = [0, 6, 0, 3][i];
    const digits = Number(offset.toFixed(decimals)) === offset ? decimals : 6;
    label.append(el('strong', '', scale), el('span', '', (offset > 0 ? '+' : '') + fmt(offset, digits) + ' s'));
    const time = el('time');
    time.dateTime = stamp;
    time.append(el('small', '', stamp.slice(0, 10) + ' '), document.createTextNode(stamp.slice(11)));
    clock.append(label, time);
    clocks.append(clock);
  });
  clocks.append(el('p', '', words.timing));

  const earth = el('section', 'oe-earth');
  const { lat, lon, h } = view.state.geodetic;
  earth.append(el('h3', '', words.point), el('small', '', 'WGS 84'), globe(lat, lon, el));
  const coords = el('dl');
  [fmt(lat / rad, 4) + '°', fmt(lon / rad, 4) + '°', fmt(h / 1000, 3) + ' km'].forEach((v, i) =>
    coords.append(el('dt', '', words.geo[i]), el('dd', '', v)));
  earth.append(coords);

  const vectors = el('section', 'oe-vectors');
  const buttons = el('div', 'oe-frames'), desc = el('p', 'oe-desc'), table = el('table');
  desc.setAttribute('aria-live', 'polite');
  const header = table.createTHead().insertRow();
  for (const [title, unit] of [[words.axis, ''], [words.position, 'km'], [words.velocity, 'km/s']]) {
    const th = el('th', '', title);
    th.append(el('small', '', unit));
    header.append(th);
  }
  const body = table.createTBody();
  function show(key: Frame) {
    select(key);
    for (const b of buttons.children) b.setAttribute('aria-pressed', String(b.textContent === key.toUpperCase()));
    desc.textContent = words[key.toUpperCase() as Uppercase<Frame>];
    body.replaceChildren();
    const { r, v } = view.state[key];
    for (const axis of ['x', 'y', 'z'] as const) {
      const row = body.insertRow();
      row.append(el('th', '', axis.toUpperCase()), el('td', '', fmt(r[axis] / 1000, 4)), el('td', '', fmt(v[axis] / 1000, 6)));
    }
  }
  for (const key of FRAMES) buttons.append(button('', key.toUpperCase(), () => show(key)));
  show(frame);
  vectors.append(el('h3', '', words.state), buttons, desc, table, el('p', '', words.note));
  grid.append(clocks, earth, vectors);
  return grid;
}

export function mount(root: HTMLElement, first: Reading, capture: () => Reading, closed: AbortSignal, host: Host) {
  const { getLang, t, button, el } = host;
  const words = text[getLang()];
  let active: AbortController | undefined;
  let frame: Frame = 'gcrf';
  closed.addEventListener('abort', () => active?.abort(), { once: true });
  const source = el('p', 'oe-source'), result = el('div'), status = el('p');
  status.setAttribute('role', 'status');
  const refresh = button('watch-btn', words.refresh, () => void run(capture()));
  root.replaceChildren(el('style', '', styles), el('h2', '', t('sky.frames.title')), el('p', '', words.subtitle), source, refresh, status, result);
  async function run(reading: Reading) {
    active?.abort();
    active = new AbortController();
    const { signal } = active;
    const { name, age, model, jd, eop, teme } = reading;
    source.textContent = [name, model, reading.source, t('sky.f.age') + ' ' + age].filter(Boolean).join(' · ');
    result.replaceChildren();
    status.textContent = teme ? t('sky.frames.busy') : words.unavailable;
    if (!teme) return;
    try {
      const view = await runOrbitTool({ kind: 'frames', jd, teme, eop }, signal);
      if (signal.aborted) return;
      status.textContent = [words.origin, view.clocks[0].replace('T', ' ') + ' UTC', words[eop.quality]].join(' · ');
      result.append(readout(host, view, words, frame, key => { frame = key; }));
    } catch {
      if (signal.aborted) return;
      status.textContent = t('sky.frames.failed');
      result.append(button('watch-btn', t('sky.retry'), () => { refresh.focus(); void run(reading); }));
    }
  }
  void run(first);
}
