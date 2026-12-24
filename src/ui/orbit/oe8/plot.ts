/**
 * OE-8's formats and its plot of residuals (docs/development/plan/S20-3B-OE8.md, section 9, "The panel"). Apart from the
 * panel, which loads its styles, so that the panel's test holds the formats without a document.
 */
import type { Determination } from '../../../orbit/oe-determine';

type Done = Extract<Determination, { status: 'done' }>;

/** The colour of each kind of residual: in the plot's dots and its legend. */
export const KIND_COLORS: Record<string, string> = {
  azel: '#87e8cb', range: '#ffbd79', range2: '#ffbd79', rate: '#9fb7ff', rate2: '#9fb7ff', pos: '#e7a6ff',
};

/** A distance with three or four figures, in metres under a kilometre; '–' when it is not a number. */
export function distance(m: number): string {
  if (!Number.isFinite(m)) return '–';
  if (m >= 1e6) return (m / 1000).toFixed(0) + ' km';
  if (m >= 1000) return (m / 1000).toPrecision(4) + ' km';
  return m.toPrecision(m >= 100 ? 4 : 3) + ' m';
}

/** A speed with three figures, in mm/s under 1 m/s; '–' when it is not a number. */
export const speedOf = (v: number): string =>
  !Number.isFinite(v) ? '–' : v >= 1 ? v.toPrecision(3) + ' m/s' : (v * 1000).toPrecision(3) + ' mm/s';

/** The residuals over their sigmas against hours from the first observation, with the ±3 band, drawn to the box's width. */
export function scatter(root: HTMLElement, d: Done, label: string) {
  const width = Math.max(300, Math.round(root.clientWidth) || 640), height = 220, left = 40, right = width - 12, top = 10, bottom = height - 28;
  const hours = Math.max(d.span / 3600, 1e-3), limit = 5;
  const x = (t: number) => left + (right - left) * t / 3600 / hours;
  const y = (v: number) => top + (bottom - top) * (limit - Math.max(-limit, Math.min(limit, v))) / (2 * limit);
  // Only numbers and fixed labels enter the SVG.
  const ticks = [-3, 0, 3].map(v => `<line x1="${left}" x2="${right}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#47596b' : '#6b7f93'}" stroke-dasharray="${v ? '4 4' : ''}"/>`
    + `<text x="${left - 6}" y="${y(v) + 4}" text-anchor="end">${v > 0 ? '+' : ''}${v}</text>`).join('');
  const steps = 4, xs = Array.from({ length: steps + 1 }, (_, i) => hours * i / steps)
    .map(h => `<text x="${x(h * 3600)}" y="${height - 8}" text-anchor="${h === 0 ? 'start' : h === hours ? 'end' : 'middle'}">${hours < 1 ? (h * 60).toFixed(hours * 60 < 8 ? 1 : 0) + ' min' : (h < 10 ? h.toFixed(1) : h.toFixed(0)) + ' h'}</text>`).join('');
  const dots = d.residuals.flatMap(r => r.values.map(v =>
    `<circle cx="${x(r.t).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${Math.abs(v) > limit ? 3.5 : 2.2}" fill="${KIND_COLORS[r.kind] ?? '#ccc'}"${Math.abs(v) > 3 ? ' stroke="#ff8f8f"' : ''}/>`)).join('');
  const band = `<rect x="${left}" y="${y(3)}" width="${right - left}" height="${y(-3) - y(3)}" fill="#1d3142" opacity="0.55"/>`;
  root.innerHTML = `<svg viewBox="0 0 ${width} ${height}" font-size="11" fill="#9fb0c2" role="img" aria-label="${label}">${band}${ticks}${xs}${dots}</svg>`;
}
