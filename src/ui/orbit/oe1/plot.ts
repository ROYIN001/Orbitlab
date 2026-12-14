import type { History } from '../../../orbit/oe-propagation';

const duration = (t: number) => [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
  .map(n => String(n).padStart(2, '0')).join(':');

function distance(m: number) {
  if (m === 0) return '0 m';
  if (m >= 1000) return (m / 1000).toFixed(3) + ' km';
  if (m >= .001) return m.toFixed(3) + ' m';
  return (m * 1e6).toPrecision(3) + ' µm';
}

/** Each reference gets its own linear scale. The table and both distances always
 * refer to the same actual sample, even when changing scale or screen size. */
export function plot(root: HTMLElement, { rows }: History, series: number) {
  const chart = root.querySelector<HTMLElement>('.chart')!;
  const point = root.querySelector<HTMLInputElement>('[type=range]')!;
  const width = chart.clientWidth, height = chart.clientHeight;
  const left = 55, right = width - 24, bottom = height - 25, top = 13;
  if (right <= left) return;
  const color = series ? '#ffbd79' : '#87e8cb';
  point.style.accentColor = color;
  const peak = Math.max(...rows.map(r => r.delta[series]));
  const [unit, factor] = peak >= 1000 ? ['km', 1e3] : peak >= 1 ? ['m', 1] : peak >= .001 ? ['mm', .001] : ['µm', 1e-6];
  const raw = Math.max(.001, peak / factor) / 4;
  const step = 10 ** Math.floor(Math.log10(raw));
  const ceiling = Math.ceil(raw / step * 2) * 2 * step;
  const x = (i: number) => left + (right - left) * i / (rows.length - 1);
  const y = (i: number) => bottom - (bottom - top) * rows[i].delta[series] / factor / ceiling;
  const seconds = rows[rows.length - 1].t;
  // Only numeric values and fixed labels enter the SVG. Imported names stay in textContent.
  let svg = `<defs><linearGradient id="oe1-wash" x1="0" y1="0" x2="0" y2="1">
    <stop stop-color="${color}" stop-opacity=".24"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/>
    </linearGradient></defs>`;
  for (let i = 0; i <= 4; i++) {
    const level = bottom - (bottom - top) * i / 4;
    const label = i === 0 ? '0 ' + unit : Number((ceiling * i / 4).toPrecision(4));
    svg += `<path d="M${left} ${level}H${right}" stroke="#2b3b4c"/>
      <text x="46" y="${level + 4}" text-anchor="end">${label}</text>`;
    if (width < 360 && i % 2) continue;
    const tick = seconds === 5400 ? 90 * i / 4 + ' min' : seconds / 3600 * i / 4 + ' h';
    svg += `<text x="${x((rows.length - 1) * i / 4)}" y="${bottom + 20}" text-anchor="middle">${tick}</text>`;
  }
  const path = rows.map((_, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(i).toFixed(2)).join('');
  chart.innerHTML = `<svg width="100%" height="100%" fill="#a9bccd" font-family="monospace" font-size="${width < 420 ? 10 : 12}">
    ${svg}<path d="${path}V${bottom}H${left}Z" fill="url(#oe1-wash)"/>
    <path d="${path}" stroke="${color}" fill="none" stroke-width="2.2" stroke-linejoin="round"/>
    <g><path d="M0 ${top}V${bottom}" stroke="${color}" stroke-dasharray="3 4"/>
    <circle r="5" stroke="#101923" stroke-width="2" fill="${color}"/></g></svg>`;
  const cursor = chart.querySelector('g')!;
  function read() {
    const i = point.valueAsNumber, r = rows[i];
    cursor.setAttribute('transform', 'translate(' + x(i) + ' 0)');
    cursor.querySelector('circle')!.setAttribute('cy', String(y(i)));
    root.querySelector('time')!.textContent = r.utc.replace('T', ' ') + ' UTC';
    root.querySelector('.elapsed')!.textContent = '+' + duration(r.t);
    point.setAttribute('aria-valuetext', r.t + ' s');
    root.querySelectorAll('.cards b').forEach((value, j) => { value.textContent = distance(r.delta[j]); });
    root.querySelector('tbody')!.innerHTML = ['X', 'Y', 'Z', 'Vx', 'Vy', 'Vz'].map((a, n) =>
      `<tr><th scope="row">${a} ${n < 3 ? 'km' : 'km/s'}</th>` +
      r.states.map(v => '<td>' + (v[n] / 1e3).toFixed(n < 3 ? 3 : 6) + '</td>').join('') + '</tr>').join('');
  }
  chart.onpointerdown = e => {
    point.valueAsNumber = Math.round((e.clientX - chart.getBoundingClientRect().left - left) / (right - left) * (rows.length - 1));
    read();
  };
  point.oninput = read;
  read();
}
