import { RAD, R_EARTH } from '../../../physics/constants';
import { norm } from '../../../physics/vec3';
import { budgetFor } from '../../../orbit/budget';
import { stateOnPlan } from '../../../orbit/maneuvers';
import { sampleTrack } from '../../../orbit/oe-track';
import type { FiniteFlight, FiniteRequest } from '../../../orbit/oe-finite';
import type { Word } from './text';

type Format = (value: number, precision?: number) => string;

function plot(root: HTMLElement, p: FiniteRequest, f: FiniteFlight, w: Word, fmt: Format) {
  const fig = root.querySelector<SVGSVGElement>('#oe4-figure')!;
  const slider = root.querySelector<HTMLInputElement>('#oe4-slider')!;
  const first = f.burns[0].ignition, seconds = f.arrival-first;
  const n = Number(slider.max);
  const samples = Array.from({length: n+1}, (_,k) => {
    const t = seconds*k/n;
    const arc = sampleTrack(f.track,seconds,t), ideal = stateOnPlan(p.plan,first+t,p.j2);
    return [arc,ideal].map(s => (norm(s.r)-R_EARTH)/1000);
  });
  const heights = samples.flat(), low = Math.min(...heights), high = Math.max(...heights);
  const step = Math.max(.001, 10**Math.floor(Math.log10(Math.max(.001, high-low)/10)));
  const lo = Math.floor(low/step)*step, hi = Math.max(lo+step,Math.ceil(high/step)*step);
  if (!Number.isFinite(hi-lo)) throw Error('Invalid comparison');
  const x = (t: number) => 64+t*342, y = (v: number) => 192-(v-lo)/(hi-lo)*170;
  const unit = seconds >= 1800 ? 3600 : seconds >= 120 ? 60 : 1;
  const timeDigits = seconds < 1 ? Math.min(9,2-Math.floor(Math.log10(seconds))) : 2;
  let chart = '';
  for (let i=0; i<=4; i++) {
    const t = i/4, X = x(t), Y = 192-t*170;
    chart += `<path d="M64 ${Y}H406M${X} 22V192" stroke="#283e50"/>
      <text x="58" y="${Y+4}" text-anchor="end">${fmt(lo+(hi-lo)*t, hi-lo < 1 ? 4 : 1)}</text>
      <text x="${X}" y="212" text-anchor="middle">${fmt(t*seconds/unit,timeDigits)}</text>`;
  }
  chart += `<text x="64" y="12">km</text><text x="440" y="212" text-anchor="end">${unit===3600?'h':unit===60?'min':'s'}</text>`;
  for (const b of f.burns) chart += `<rect x="${x((b.ignition-first)/seconds)}" y="22"
    width="${342*(b.cutoff-b.ignition)/seconds}" height="170" fill="#6ec7cc" opacity=".19"/>`;
  for (const k of [0,1]) {
    const points = samples.map((row,i) => x(i/n).toFixed(2)+','+y(row[k]).toFixed(2)).join(' ');
    chart += `<polyline stroke="${k ? '#ffbf7a' : '#78e6cc'}" stroke-width="${k ? 2 : 2.6}"
      stroke-dasharray="${k ? '6 5' : 'none'}" stroke-linejoin="round" fill="none" points="${points}"/>`;
  }
  fig.innerHTML = `<g font-size="12" fill="#afc5d5">${chart}</g>
    <path class="cursor" stroke="#a9c5d5" stroke-dasharray="3 4"/>
    <circle r="5" stroke="#78e6cc" stroke-width="2.5" fill="#0b1520"/>`;
  fig.setAttribute('aria-label',w('mission'));
  slider.setAttribute('aria-label',w('since'));
  function read() {
    const k = Number(slider.value), t = seconds*k/n, alt = samples[k][0], X = String(x(k/n));
    fig.querySelector('.cursor')!.setAttribute('d','M'+X+' 22V192');
    const dot = fig.querySelector('circle')!;
    dot.setAttribute('cx',X);
    dot.setAttribute('cy',String(y(alt)));
    const active = f.burns.findIndex(b => b.ignition <= first+t && first+t < b.cutoff);
    const status = active < 0 || k === n ? w('off') : w('on')+' '+(active+1);
    const clock = seconds < 60 ? fmt(t,Math.max(3,timeDigits))+' s'
      : [Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60].map(z => String(z).padStart(2,'0')).join(':');
    root.querySelector('#oe4-alt')!.textContent = fmt(alt,3)+' km';
    root.querySelector('#oe4-state')!.textContent = status;
    root.querySelector('#oe4-clock')!.textContent = 'T + '+clock;
    slider.setAttribute('aria-valuetext',clock+' · '+fmt(alt,3)+' km · '+status);
  }
  slider.oninput = read;
  read();
}

export function displayFlight(root: HTMLElement, p: FiniteRequest, f: FiniteFlight, w: Word, fmt: Format) {
  const el = (q: string) => root.querySelector<HTMLElement>(q)!;
  const ideal = budgetFor(p.plan,p.craft), actual = budgetFor(f,p.craft);
  const loss = f.burns.reduce((x,b) => x+b.loss,0), change = f.totalDv-p.plan.totalDv;
  const metrics = el('#oe4-metrics'), events = el('#oe4-sequence');
  metrics.replaceChildren();
  events.replaceChildren();
  function row(parent: HTMLElement, values: string[], header = false) {
    const row = document.createElement('tr');
    for (const value of values) {
      const cell = document.createElement(header ? 'th' : 'td');
      cell.textContent = value;
      row.append(cell);
    }
    parent.append(row);
  }
  const both = [p.plan.final,f.final];
  row(metrics,['Δv · m/s',fmt(p.plan.totalDv),fmt(f.totalDv)]);
  row(metrics,[w('gravity')+' · m/s','—',fmt(loss,4)]);
  row(metrics,[w('used')+' · kg',ideal.enough ? fmt(ideal.used) : w('short'),fmt(actual.used)]);
  row(metrics,[w('left')+' · kg',ideal.enough ? fmt(ideal.left) : '—',fmt(actual.left)]);
  row(metrics,[w('peri')+' · km',...both.map(o => fmt((o.a*(1-o.e)-R_EARTH)/1000))]);
  row(metrics,[w('apo')+' · km',...both.map(o => o.e>=1 ? '—' : fmt((o.a*(1+o.e)-R_EARTH)/1000))]);
  row(metrics,[w('incl')+' · °',...both.map(o => fmt(o.i*RAD,4))]);
  row(events,['#',w('ignite')+' (s)',w('stop')+' (s)',w('span')+' (s)','Δv (m/s)',w('used')+' (kg)',w('gravity')+' (m/s)'],true);
  f.burns.forEach((b,k) => row(events,[String(k+1),fmt(b.ignition,3),fmt(b.cutoff,3),
    fmt(b.cutoff-b.ignition,3),fmt(norm(b.dv),3),fmt(actual.burns[k].propellant,3),fmt(b.loss,5)]));
  const replay = f.mode === 'replay';
  el('.badge').textContent = replay ? w('uncorrected') : '✓ '+w('confirmed');
  el('.badge').classList.toggle('ideal',replay);
  el('#oe4-mode').textContent = w(f.mode);
  el('#oe4-orientation').textContent = p.j2 && f.orientation !== 'data' ? w(f.orientation) : '';
  const bar = el('.bar');
  bar.replaceChildren();
  function stat(label: string, value: string, style = '') {
    const cell = document.createElement('div'), head = document.createElement('span'), num = document.createElement('b');
    head.className = 'dim';
    head.textContent = label;
    num.className = style;
    num.textContent = value;
    cell.append(head,num);
    bar.append(cell);
  }
  const signed = (value: number) => value !== 0 && Math.abs(value) < .00001
    ? value.toExponential(2) : fmt(value,5);
  stat(w('cost'), (change>0 ? '+' : '')+signed(change)+' m/s','mint');
  stat(w('gravity'),signed(loss)+' m/s','gold');
  if (replay) stat(w('min'),fmt(f.height/1000)+' km');
  else stat(w('error'),(f.miss < .001 ? '< 1' : fmt(f.miss*1000,1))+' mm · '+
    (f.speedError < .000001 ? '< 0.001' : fmt(f.speedError*1000,3))+' mm/s');
  plot(root,p,f,w,fmt);
}
