import type { Rel6 } from '../../../astro/tools/relative';
import type { Sample } from '../../../orbit/oe-relative-data';
import type { Word } from './text';

export type Model = 'cw' | 'ya';
export type Format = (v: number, precision?: number) => string;

export function distance(m: number, fmt: Format) {
  if (m < .001 && m !== 0) return '< 1 mm';
  if (m >= 10000) return fmt(m / 1000, 3) + ' km';
  if (m >= 1 || m === 0) return fmt(m, 3) + ' m';
  return fmt(m * 1000, 1) + ' mm';
}

export const axes = ['radial','along','cross'] as const;
const pairs = [[1,0],[1,2],[0,2]];
const digits = (x: number) => x.toFixed(2);
const extent = (values: number[]) => [Math.min(0,...values), Math.max(0,...values)];
function nice(v: number) {
  const scale = 10 ** Math.floor(Math.log10(v));
  return ([1,2,2.5,5,10].find(d => d*scale >= v) ?? 10) * scale;
}

function line(x: number, y: number, a: number, b: number, strong = false) {
  return `<path d="M${x} ${y}L${a} ${b}" stroke="${strong ? '#526579' : '#223343'}"/>`;
}
const tick = (x: number, y: number, value: string, anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>`;

/** Draw the samples once. The two markers and time cursors move without
 * reconstructing the paths. All SVG coordinates come from finite values. */
function curves(el: HTMLElement, rows: Sample[], model: Model, grid: string,
  xy: (v: Rel6, i: number) => [number,number], cursor = false) {
  const points = (key: 'exact' | Model) => rows.map((r,i) => xy(r[key],i).map(digits).join(',')).join(' ');
  el.innerHTML = `<svg width="100%" height="100%" aria-hidden="true">${grid}
    <polyline points="${points('exact')}"/><polyline class="approx" points="${points(model)}"/>
    <g class="cursor">${cursor ? '<path d="M0 -100v200" stroke="#90a5bb" stroke-dasharray="2 3"/>' : ''}
      <circle r="${cursor ? 4 : 6}" fill="#76efd4" stroke="#09121d" stroke-width="2"/></g>
    <rect width="8" height="8" x="-4" y="-4" fill="none" stroke="#ffbf7b" stroke-width="1.7"/></svg>`;
  const dot = el.querySelector('g')!, box = el.querySelector('rect')!;
  return (i: number) => {
    dot.setAttribute('transform', 'translate(' + xy(rows[i].exact,i) + ')');
    box.setAttribute('transform', 'translate(' + xy(rows[i][model],i) + ') rotate(45)');
  };
}

export function projection(el: HTMLElement, rows: Sample[], model: Model, plane: number, fmt: Format, word: Word) {
  const [a,b] = pairs[plane], w = el.clientWidth, h = el.clientHeight;
  const span = (j: number) => extent(rows.flatMap(r => [r.exact[j],r[model][j]]));
  const [xmin,xmax] = span(a), [ymin,ymax] = span(b);
  const big = Math.max(-xmin,xmax,-ymin,ymax) >= 1e8;
  const left = big ? 69 : 54, right = w - (big ? 34 : 24), top = 26, bottom = h - 36;
  const scale = .9 * Math.min((right-left)/Math.max(.02,xmax-xmin), (bottom-top)/Math.max(.02,ymax-ymin));
  if (!(scale > 0)) return () => {};
  const x = (n: number) => (left+right)/2 + scale*(n-(xmin+xmax)/2);
  const y = (n: number) => (top+bottom)/2 - scale*(n-(ymin+ymax)/2);
  const step = nice((big ? 70 : 48)/scale), unit = step >= 1000 ? 1000 : 1, suffix = unit === 1 ? 'm' : 'km';
  let grid = '';
  for (let i = Math.ceil((left-x(0))/(scale*step)); x(i*step) <= right; i++) {
    grid += line(x(i*step),top,x(i*step),bottom,i===0) + tick(x(i*step),bottom+16,fmt(i*step/unit,4));
  }
  for (let i = Math.ceil((y(0)-bottom)/(scale*step)); y(i*step) >= top; i++) {
    grid += line(left,y(i*step),right,y(i*step),i===0) + tick(left-7,y(i*step)+4,fmt(i*step/unit,4),'end');
  }
  grid += tick(left,14,'RSW'[b]+' · '+suffix,'start') + tick(right,h-4,'RSW'[a]+' · '+suffix,'end');
  grid += `<circle cx="${x(0)}" cy="${y(0)}" r="7" stroke="#c6d9eb" fill="#0b1621"/>
    <circle cx="${x(0)}" cy="${y(0)}" r="2.4" fill="#dbeaf3"/>`;
  const start = rows[0].exact;
  const x0 = x(start[a]), y0 = y(start[b]);
  // The initial tangent can differ greatly from a chord through a later
  // point. Keep the arrow within the first segment before a turn or reversal.
  const dx = start[3+a], dy = -start[3+b];
  if (dx || dy) {
    const angle = Math.atan2(dy,dx), c = Math.cos(angle), s = Math.sin(angle);
    let length = 0;
    for (const { exact } of rows) {
      const u = x(exact[a])-x0, v = y(exact[b])-y0, along = u*c + v*s;
      if (along < length || Math.abs(u*s - v*c) > 2) break;
      length = Math.min(16,along);
      if (length === 16) break;
    }
    if (length >= 7) grid += `<path class="heading" fill="#d2fff5" transform="translate(${x0} ${y0}) rotate(${angle*180/Math.PI}) scale(${length/16})" d="M5 -5L16 0 5 5Z"/>
      <circle cx="${x0}" cy="${y0}" r="3" stroke="#f0fffc" fill="#15232e"/>`;
  }
  el.setAttribute('aria-label', word('paths') + ' · ' + word(axes[a]) + ' / ' + word(axes[b]) + ' · ' + word('origin') + ' (0, 0)');
  return curves(el, rows, model, grid, v => [x(v[a]),y(v[b])]);
}

// All three plots and the time labels must share one horizontal scale.
export function timeScale(rows: Sample[], model: Model, timeline: HTMLElement) {
  const wide = (v: Rel6) => Math.max(Math.abs(v[0]),Math.abs(v[1]),Math.abs(v[2])) >= 1e7;
  const left = rows.some(r => wide(r.exact) || wide(r[model])) ? 76 : 54, right = 22;
  timeline.style.margin = '0 ' + right + 'px 0 ' + left + 'px';
  return { left, right };
}

export function history(el: HTMLElement, rows: Sample[], model: Model, axis: number,
  fmt: Format, seek: (i: number) => void, { left, right }: ReturnType<typeof timeScale>) {
  const { width: w, height: h } = el.getBoundingClientRect();
  const [low,high] = extent(rows.flatMap(r => [r.exact[axis],r[model][axis]]));
  const top = Math.max(.01,Math.abs(low),high);
  const scale = 10**Math.floor(Math.log10(top));
  const bound = Math.ceil(top/scale*2)*scale/2;
  const unit = bound >= 10000 ? 1000 : 1;
  const width = w-left-right;
  const x = (i: number) => left + i*width/(rows.length-1);
  const y = (v: number) => h/2 - v/bound*(h/2-9);
  let grid = '';
  for (const k of [1,0,-1]) {
    const v = k*bound;
    grid += line(left,y(v),w-right,y(v),!k) + tick(left-7,y(v)+3,fmt(v/unit,4),'end');
  }
  for (let i=0; i<=4; i++) {
    const u = left+width*i/4;
    grid += line(u,9,u,h-9);
  }
  el.onpointerdown = e => {
    const f = (e.clientX - el.getBoundingClientRect().left - left)/width;
    seek(Math.round((rows.length-1)*Math.max(0,Math.min(f,1))));
  };
  const update = curves(el,rows,model,grid,(v,i) => [x(i),y(v[axis])],true);
  const value = el.parentElement!.querySelector('b')!;
  const suffix = unit === 1 ? ' m' : ' km';
  return (i: number) => {
    value.textContent = fmt(rows[i].exact[axis]/unit,3) + suffix;
    update(i);
  };
}
