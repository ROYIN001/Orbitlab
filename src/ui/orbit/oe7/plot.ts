import type { Carried } from '../../../orbit/oe-uncertainty';

const duration = (t: number) => [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
  .map(n => String(n).padStart(2, '0')).join(':');

export function distance(m: number) {
  if (m >= 1e6) return (m / 1000).toFixed(0) + ' km';
  if (m >= 1000) return (m / 1000).toPrecision(4) + ' km';
  return m.toPrecision(m >= 100 ? 4 : 3) + ' m';
}

export const COLORS = ['#87e8cb', '#ffbd79', '#9fb7ff'];
/** Past this the cloud is longer than the checks behind the corrected figures cover. */
export const LONG = 0.1;

type Words = { young: string };

/** The first row whose cloud is longer than LONG, or −1. The red region starts there, at the first row too. */
export const longFrom = (rows: Carried['rows']): number => rows.findIndex(r => r.size > LONG);
/** Whether a sample lies in the red region: from the first long cloud on, though a later one may be shorter. */
export const longAt = (rows: Carried['rows'], i: number): boolean => longFrom(rows) >= 0 && i >= longFrom(rows);
/** `inward` is shown from one revolution on; before that the words say it is too early. */
export const inwardOf = (row: Carried['rows'][number], period: number, young: string): string =>
  row.t >= period ? distance(Math.abs(row.inward)) : young;
/** The decades of the logarithmic scale; with every figure 0 (typed figures that underflow), one decade from 0.1 m. */
export function decades(rows: Carried['rows']): { low: number; high: number } {
  const all = rows.flatMap(r => [...r.curved, r.linear[0]]).filter(x => x > 0 && Number.isFinite(x));
  if (!all.length) return { low: -1, high: 0 };
  const low = Math.floor(Math.log10(Math.max(0.1, Math.min(...all))));
  return { low, high: Math.max(low + 1, Math.ceil(Math.log10(Math.max(...all)))) };
}
type Estimate = { radial: number; along: number; cross: number };

/** One logarithmic scale for the three directions. The cards, the table and the cursor always read the same sample. */
export function plot(root: HTMLElement, { rows, period }: Carried, estimate: (seconds: number) => Estimate, w: Words) {
  const chart = root.querySelector<HTMLElement>('.chart')!;
  const point = root.querySelector<HTMLInputElement>('[type=range]')!;
  const width = chart.clientWidth, height = chart.clientHeight;
  const left = 55, right = width - 24, bottom = height - 25, top = 13;
  if (right <= left) return;
  const { low, high } = decades(rows);
  const x = (i: number) => left + (right - left) * i / (rows.length - 1);
  const y = (m: number) => bottom - (bottom - top) * (Math.log10(Math.max(m, 10 ** low)) - low) / (high - low);
  const seconds = rows[rows.length - 1].t;
  // Only numeric values and fixed labels enter the SVG.
  let svg = '';
  for (let d = low; d <= high; d++) {
    const level = y(10 ** d);
    const label = d >= 3 ? 10 ** (d - 3) + ' km' : 10 ** d + ' m';
    svg += `<path d="M${left} ${level}H${right}" stroke="#2b3b4c"/><text x="46" y="${level + 4}" text-anchor="end">${label}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    if (width < 360 && i % 2) continue;
    svg += `<text x="${x((rows.length - 1) * i / 4)}" y="${bottom + 20}" text-anchor="middle">${seconds / 3600 * i / 4} h</text>`;
  }
  const edge = longFrom(rows);
  if (edge >= 0) svg += `<rect x="${x(edge)}" y="${top}" width="${right - x(edge)}" height="${bottom - top}" fill="#ff8f8f" opacity=".09"/>`;
  const line = (value: (i: number) => number) => rows.map((_, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(value(i)).toFixed(2)).join('');
  COLORS.forEach((color, k) => {
    svg += `<path d="${line(i => rows[i].curved[k])}" stroke="${color}" fill="none" stroke-width="2.2" stroke-linejoin="round"/>`;
  });
  svg += `<path d="${line(i => rows[i].linear[0])}" stroke="${COLORS[0]}" fill="none" stroke-width="1.4" stroke-dasharray="5 5"/>`;
  chart.innerHTML = `<svg width="100%" height="100%" fill="#a9bccd" font-family="monospace" font-size="${width < 420 ? 10 : 12}">
    ${svg}<g><path d="M0 ${top}V${bottom}" stroke="#eaf1f7" stroke-dasharray="3 4"/>
    ${COLORS.map(color => `<circle r="4.5" stroke="#101923" stroke-width="2" fill="${color}"/>`).join('')}</g></svg>`;
  const cursor = chart.querySelector('g')!;
  function read() {
    const i = point.valueAsNumber, r = rows[i];
    cursor.setAttribute('transform', 'translate(' + x(i) + ' 0)');
    cursor.querySelectorAll('circle').forEach((dot, k) => dot.setAttribute('cy', String(y(r.curved[k]))));
    root.querySelector('time')!.textContent = r.utc.replace('T', ' ') + ' UTC';
    root.querySelector('.elapsed')!.textContent = '+' + duration(r.t);
    point.setAttribute('aria-valuetext', r.t + ' s');
    root.querySelectorAll('.cards b').forEach((value, k) => { value.textContent = distance(r.curved[k]); });
    const e = estimate(r.t), table = [e.radial, e.along, e.cross];
    root.querySelectorAll('tbody tr').forEach((line, k) => {
      const cells = line.querySelectorAll('td');
      [r.curved[k], r.linear[k], table[k]].forEach((m, c) => { cells[c].textContent = distance(m); });
    });
    root.querySelector('.inward')!.textContent = inwardOf(r, period, w.young);
    root.querySelector('.size')!.textContent = (r.size * 100).toPrecision(2) + ' %';
    root.querySelector<HTMLElement>('.long')!.hidden = !longAt(rows, i);
  }
  chart.onpointerdown = e => {
    point.valueAsNumber = Math.round((e.clientX - chart.getBoundingClientRect().left - left) / (right - left) * (rows.length - 1));
    read();
  };
  point.oninput = read;
  read();
}
