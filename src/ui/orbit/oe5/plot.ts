import type { State } from '../../../astro/base/frames';
import { keplerUniversal } from '../../../astro/base/kepler';
import type { Arc, TransferRequest } from '../../../orbit/oe-lambert';
import { sampleTrack } from '../../../orbit/oe-track';
import { DEG, R_EARTH as earth, MU_EARTH } from '../../../physics/constants';
import { norm } from '../../../physics/vec3';
import { globe } from './globe';

const W = 500, H = 422;
type Point = [number, number];
const attr = (points: Point[]) => points.map(p => p.join(',')).join(' ');

/** Each branch is projected onto B's plane and shares the same scale. */
export function plot(box: HTMLElement, p: TransferRequest, arcs: Arc[], selected: number, utc: string) {
  const tilt = p.tilt * DEG, co = Math.cos(tilt), si = Math.sin(tilt);
  const x = earth + p.from * 1000, radius = earth + p.to * 1000, u = p.angle * DEG;
  const project = ({ r }: State): Point => [r.x, r.y * co + r.z * si];
  const lines = arcs.map(a => {
    if (a.status !== 'clear') return [];
    if (a.flight?.status === 'corrected') return a.flight.track.map(project);
    // Do not compare a verified numerical arc to an uncorrected alternative.
    return p.model && a !== arcs[selected] ? [] : a.line;
  });
  const a = arcs[selected], f = a.flight;
  if (p.model && f?.status !== 'corrected') lines[1 - selected] = [];
  let x0 = -earth, y0 = -earth, x1 = earth, y1 = earth;
  for (const line of lines) for (const [px, py] of line) {
    x0 = Math.min(x0, px); x1 = Math.max(x1, px);
    y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  const k = Math.min((W - 84) / (x1 - x0), (H - 72) / (y1 - y0));
  const cx = W / 2 - (x0 + x1) * k / 2, cy = H / 2 + (y0 + y1) * k / 2;
  const pos = (a: number, b: number): Point => [+(cx + k * a).toFixed(2), +(cy - k * b).toFixed(2)];
  const endpoint = (radius: number, angle: number, name: string, color: string) => {
    const [a, b] = pos(radius * Math.cos(angle), radius * Math.sin(angle));
    const dx = Math.cos(angle) * 20, dy = -Math.sin(angle) * 20;
    return `<g transform="translate(${a} ${b})" fill="${color}">
      <circle r="8" fill="#060e1e" stroke="${color}" stroke-width="1.5"/><circle r="4.5"/>
      <text x="${dx}" y="${dy + 6}" text-anchor="middle" stroke="#060e1e" stroke-width="5" paint-order="stroke">${name}</text></g>`;
  };
  const path = lines[selected].map(pt => pos(...pt)), other = lines[1 - selected]?.map(pt => pos(...pt));
  const burnPath = (start: number, end: number) => {
    if (f?.status !== 'corrected' || end <= start) return '';
    const points = path.filter((_,i) => f.track[i].t >= start - 1e-8 && f.track[i].t <= end + 1e-8);
    return `<path d="M${attr(points)}" stroke="var(--sun)" stroke-width="4.5"/>`;
  };
  const burn = f?.status === 'corrected' && f.powered;
  const firing = burn ? burnPath(0,burn.secondsA) + burnPath(p.seconds-burn.secondsB,p.seconds) : '';
  const at = (t: number) => f?.status === 'corrected' ? sampleTrack(f.track, p.seconds, t)
    : keplerUniversal({ r: { x, y: 0, z: 0 }, v: a.v1 }, t, MU_EARTH);
  const arrow = (t: number) => {
    const point = at(t);
    const [a,b] = pos(...project(point));
    const rot = Math.atan2(-point.v.y * co - point.v.z * si, point.v.x) / DEG;
    return `translate(${a} ${b}) rotate(${rot})`;
  };
  const branch = selected ? 'var(--iris)' : 'var(--sea)';
  const compare = selected ? 'var(--sea)' : 'var(--iris)';
  const pct = (n: number) => n * 100 + '%';
  const d = k * earth;
  const same = Math.hypot(x - radius * Math.cos(u), radius * Math.sin(u)) * k < 36;
  box.innerHTML = `<canvas class="stars" width="960" height="800" aria-hidden="true"></canvas><div class="space" aria-hidden="true">
    <canvas class="planet" style="left:${pct((cx-d)/W)};top:${pct((cy-d)/H)};width:${pct(2*d/W)}"></canvas>
    <svg viewBox="0 0 ${W} ${H}" fill="none">
      <g stroke-linejoin="round" stroke-linecap="round">
        <polyline stroke="${branch}" stroke-width="2.7" points="${attr(path)}"/>
        ${other?.length ? `<path d="M${attr(other)}" stroke="${compare}" stroke-width="1.65" stroke-dasharray="6 7" opacity=".8"/>` : ''}
        ${firing}
      </g>
      <path d="M-8 -5 L6 0 L-8 5 L-5 0Z" fill="${branch}" transform="${arrow(p.seconds * 0.156)}"/>
      ${endpoint(x,0,same ? '' : 'A','#7ff7d5')}${endpoint(radius,u,same ? 'A/B' : 'B','#ffbf71')}
      <g data-dot><circle r="13" fill="#ffffff38"/><circle r="6" stroke="#071220" stroke-width="2" fill="#fff"/></g>
    </svg>
  </div>`;
  const sky = box.querySelector<HTMLCanvasElement>('.stars')!.getContext('2d');
  if (sky) {
    // A fixed star field for depth. No random numbers enter a calculation.
    for (let i = 1; i < 280; i++) {
      sky.fillStyle = 'rgba(173,210,255,' + (0.13 + (i%15)/28) + ')';
      sky.beginPath();
      sky.arc(480 * (1+Math.sin(i*443.3)),400 * (1+Math.cos(i*i*12.93)),i%21 ? 1 : 1.8,0,2*Math.PI);
      sky.fill();
    }
  }
  const dot = box.querySelector('[data-dot]')!;
  const paint = globe(box.querySelector<HTMLCanvasElement>('.planet')!, utc, tilt);
  return (t: number, playing = false) => {
    const point = at(t), [a,b] = pos(...project(point));
    dot.setAttribute('transform', `translate(${a} ${b})`);
    if (burn) dot.classList.toggle('firing', t < burn.secondsA || (t >= p.seconds - burn.secondsB && t < p.seconds));
    paint(t, playing);
    return { height: (norm(point.r) - earth) / 1000, speed: norm(point.v) / 1000 };
  };
}
