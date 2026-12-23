/** OE-9's chart: the history's mean heights with the fitted line, the expected fall after it and the window along the bottom. */
import type { HistoryLife } from '../../../orbit/oe-history-life';

export const COLORS = { sets: '#87e8cb', fit: '#ffbd79', fall: '#9fb7ff', window: '#e7a6ff' };

/** The least of 1, 2, 5, 10, 20, ... km that parts the span into five or fewer. */
function stepOf(span: number): number {
  const ten = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(span / 5, 1))));
  return [1, 2, 5, 10].map(k => k * ten).find(s => span / s <= 5)!;
}
/** Dates for the axis, each of a Julian date: a day of a month, a month of a year, a year. */
export interface DayWords { day(jd: number): string; month(jd: number): string; year(jd: number): string }
/** The room a letter takes at most, in the size of the type: for a label not to leave the chart or meet the next. */
const LETTER = 0.62;
const jdOfYear = (y: number) => Date.UTC(y, 0, 1) / 86400000 + 2440587.5;

export function chart(root: HTMLElement, d: HistoryLife, horizonDays: number, now: number, words: { now: string }, dates: DayWords) {
  const width = Math.max(300, Math.round(root.clientWidth) || 640), height = 290, left = 46, right = width - 14, top = 12, bottom = height - 46;
  const first = d.points[0].t, end = d.from + horizonDays;
  const { expected = null, early = null, late = null } = d.life ?? {};
  const far = d.life ? Math.min(end, d.from + (late ?? horizonDays)) : d.points[d.points.length - 1].t;
  const last = Math.max(first + 1, far + (far - first) * 0.03);
  const heights = [...d.points.map(p => p.h), ...d.curve.map(p => p.h)].map(h => h / 1000);
  const span = Math.max(...heights) - Math.min(...heights);
  const step = stepOf(span), type = width < 420 ? 10 : 12;
  const low = Math.floor(Math.min(...heights) / step) * step, high = Math.ceil((Math.max(...heights) + span * 0.02) / step) * step;
  const x = (t: number) => left + (right - left) * (t - first) / (last - first);
  const y = (km: number) => top + (bottom - top) * (high - km) / Math.max(high - low, 1e-9);
  // Only numbers and packaged labels enter the SVG.
  let svg = '';
  for (let km = low; km <= high; km += step) svg += `<path d="M${left} ${y(km)}H${right}" stroke="#2b3b4c"/><text x="${left - 7}" y="${y(km) + 4}" text-anchor="end">${km}</text>`;
  const years = (last - first) / 365.25;
  if (years > 2.5) {
    const every = Math.max(1, Math.ceil(years / (width / 70)));
    const from = new Date((first - 2440587.5) * 86400000).getUTCFullYear() + 1;
    for (let yr = from; jdOfYear(yr) < last; yr += every) svg += `<path d="M${x(jdOfYear(yr))} ${bottom}v5" stroke="#6b7f93"/><text x="${x(jdOfYear(yr))}" y="${height - 8}" text-anchor="middle">${dates.year(jdOfYear(yr) + 1)}</text>`;
  } else {
    // as many labels as have room, and no month twice
    const label = last - first < 120 ? dates.day : dates.month;
    const wide = Math.max(...[first, last].map(at => label(at).length)) * type * LETTER + 14;
    const parts = Math.max(1, Math.min(3, Math.floor((right - left) / wide) - 1, Math.floor(last - first)));
    for (let i = 0; i <= parts; i++) {
      const at = first + (last - first) * i / parts;
      svg += `<text x="${x(at)}" y="${height - 8}" text-anchor="${i === 0 ? 'start' : i === parts ? 'end' : 'middle'}">${label(at)}</text>`;
    }
  }
  const path = (ps: { t: number; h: number }[]) => ps.map((p, k) => `${k ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.h / 1000).toFixed(1)}`).join('');
  if (now > first && now < last) {
    const out = x(now) + 4 + words.now.length * type * LETTER > right;
    svg += `<path d="M${x(now)} ${top}V${bottom}" stroke="#6b7f93" stroke-dasharray="3 4"/><text x="${x(now) + (out ? -4 : 4)}" y="${top + 10}"${out ? ' text-anchor="end"' : ''}>${words.now}</text>`;
  }
  svg += d.points.map(p => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.h / 1000).toFixed(1)}" r="2.4" fill="${COLORS.sets}"/>`).join('');
  if (d.drag.ok) svg += `<path d="${path(d.points.map(p => ({ t: p.t, h: p.fit! })))}" stroke="${COLORS.fit}" fill="none" stroke-width="1.6"/>`;
  if (d.curve.length) svg += `<path d="${path(d.curve.filter(p => p.t <= last))}" stroke="${COLORS.fall}" fill="none" stroke-width="2.2"/>`;
  if (d.life && early !== null) {
    const a = x(d.from + early), b = late === null ? right : x(d.from + late), at = bottom + 14;
    svg += `<rect x="${a}" y="${at - 4}" width="${Math.max(3, b - a)}" height="8" rx="4" fill="${COLORS.window}" opacity=".55"/>`;
    if (expected !== null) svg += `<circle cx="${x(d.from + expected)}" cy="${at}" r="5.5" fill="${COLORS.window}" stroke="#101923" stroke-width="2"/>`;
  }
  root.innerHTML = `<svg viewBox="0 0 ${width} ${height}" font-size="${type}" fill="#a9bccd" role="img">${svg}</svg>`;
}
