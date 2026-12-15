import type { Arc, Transfer, TransferRequest } from '../../../orbit/oe-lambert';
import { expenditure } from '../../../orbit/oe-vessel';
import type { Key, Num, Word } from './text';
import { lambertIcon } from './icons';

const active = (a: Arc) => a.flight?.status === 'corrected' ? a.flight : a;
const total = (a: Arc) => active(a).departure + active(a).arrival;
export const error = (a: Arc): Key | undefined => {
  if (a.status !== 'clear') return a.status;
  const f = a.flight;
  if (!f || f.status === 'corrected') return;
  if (f.status === 'low') return 'lowNote';
  if (f.status === 'shortfall') return 'notEnough';
  if (f.status === 'fuel' || f.status === 'reserve' || f.status === 'limit' || f.status === 'overlap') return f.status;
  return 'unverified';
};

export function output(root: HTMLElement, word: Word, num: Num) {
  const box = (q: string) => root.querySelector<HTMLElement>(q)!;
  const row = (title: string, value: string) => '<div class="metric"><span>' + title + '</span><b>' + value + '</b></div>';
  const metric = (key: Key, value: string) => row(word(key), value);
  const title = (k: Key) => '<h4>' + word(k) + '</h4>';
  const km = (h: number) => num(h / 1000) + ' km';
  const dv = (n: number) => num(n) + ' m/s';
  // Near the tank limit, a real deficit must not round to "0 kg".
  const kg = (n: number) => n <= 0 ? '0 kg' : n < 1e-6 ? '&lt;1 mg' : n < .001
    ? num(n * 1e6) + ' mg' : n < .1 ? num(n * 1000) + ' g' : num(n, 1) + ' kg';
  const warn = (key: Key) => '<p class="warn">' + word(key) + '</p>';
  const distance = (m: number) => m >= 1000 ? km(m) : m >= 1 ? num(m, 3) + ' m'
    : m < 1e-5 ? '<0.01 mm' : num(m * 1e3, 3) + ' mm';
  const badge = '<span class="verified">' + lambertIcon('check') + word('clear') + '</span>';
  const sensitivity = (errors: (number | null)[]) => {
    const value = (n:number | null) => n === null ? word('unverified') : distance(n);
    const data = errors.map((m,i) => row((i ? '+' : '−') + num(.1) + ' m/s', m === null
      ? word('unverified') : num(m) + ' m')).join('');
    return '<details class="sensitivity"><summary tabindex="0"><span>' + word('sensitive') + '</span><b>'
      + value(errors[1]) + '</b>' + lambertIcon('next') + '</summary><p>' + word('sensitivity') + '</p>' + data + '</details>';
  };
  const timing = (p: TransferRequest, result: Extract<Transfer, { minimum: number }>) =>
    metric('maximum', String(result.maximum)) + (p.turns ? metric('minimum', num(result.minimum, 6) + ' s') : '');
  function cards(arcs: Arc[], select: (i: number) => void) {
    box('.results h3').textContent = word(arcs.length > 1 ? 'choices' : 'solution');
    const buttons = arcs.map((arc,i) => {
      const b = document.createElement('button');
      const name = word(arcs.length === 1 ? 'single' : i ? 'right' : 'left');
      const reason = error(arc);
      const viable = !reason;
      b.className = (i ? 'iris' : 'sea') + (reason ? ' warn' : '');
      const amount = viable ? '<b>' + num(total(arc)) + ' <small>m/s</small></b>' : '';
      const detail = reason ? word(reason === 'lowNote' ? 'initialLow' : reason) : word('total');
      const low = viable || arc.status === 'earth' ? word('low') + ' ' + km(active(arc).height) : word('unverified');
      b.innerHTML = '<div class="spread"><strong><i></i>' + name + '</strong>' + amount + '</div>'
        + '<div class="spread"><small>' + detail + '</small><small>' + low + '</small></div>';
      b.onclick = () => select(i);
      return b;
    });
    box('.cards').replaceChildren(...buttons);
  }
  function show(p: TransferRequest, r: Extract<Transfer,{ status:'ok' }>, i: number) {
    const { arcs, sources } = r;
    const a = arcs[i], other = arcs[1-i];
    const v = active(a), real = v.status === 'corrected';
    const reason = error(a);
    box('.outcome small').textContent = p.model?.finite ? word('powered') : word('impulse');
    box('.cards').querySelectorAll('button').forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    const times = timing(p, r);
    box('.direction').textContent = word(r.direction);
    box('.timing').innerHTML = '';
    box('.inspection').innerHTML = '<section>' + title('time') + times + '</section>';
    box('.metrics').innerHTML = a.status === 'earth' ? metric('low', km(a.height)) : '';
    // The warning has its own live region, including for non-plottable branches.
    box('.live').textContent = reason ? '' : word('clear') + ' · ' + word('total') + ' ' + dv(total(a));
    if (a.status !== 'clear') return false;
    const model = p.model;
    let summary = '';
    if (reason) summary += title('model') + metric('total',dv(a.departure + a.arrival)) + metric('low',km(a.height));
    if (!reason && other && !error(other)) {
      const diff = total(other) - total(a);
      const gap = v.height - active(other).height;
      if (diff > .01) summary += '<div class="benefit">' + word('less') + ' ' + dv(diff) + '</div>';
      else if (gap > 10) summary += '<div class="benefit">' + word('more') + ' ' + km(gap) + '</div>';
    }
    const ratio = total(a) > 0 ? 100 * v.departure / total(a) : 0;
    summary += '<div class="split"><div><span>' + word('start') + '</span><b>' + dv(v.departure) + '</b></div>'
      + '<div><span>' + word('end') + '</span><b>' + dv(v.arrival) + '</b></div></div>'
      + '<div class="budget-line"><i style="width:' + ratio + '%"></i></div>';
    const format = (n: number) => n.toExponential(2);
    let diagnostics = title(real ? 'fullCheck' : 'kepler');
    if (!reason) {
      summary += '<div class="check">' + title(real ? 'offset' : 'check');
      if (real) {
        const seed = v.seedIssue === 'fuel' ? 'initialFuel' : v.seedIssue === 'overlap' ? 'overTime' : 'initialLow';
        summary += '<div class="split"><div><span>' + word('before') + '</span><b>' + (v.rawMiss === null ? word(seed) : distance(v.rawMiss))
          + '</b></div><i>' + lambertIcon('next') + '</i><div><span>' + word('after') + '</span><b>'
          + distance(v.miss) + '</b></div></div>';
      } else summary += metric('kepler', distance(v.miss));
      summary += badge + (real ? sensitivity(v.sensitivity) : '') + '</div>';
    } else if (a.flight?.rawMiss != null) summary += metric('before',distance(a.flight.rawMiss));
    if (real) diagnostics += metric('steps', String(v.iterations))
      + metric('consistency', format(v.positionDelta) + ' m · ' + format(v.speedError * 1000) + ' mm/s');
    if (real && v.powered) diagnostics += metric('speedMiss', format(v.powered.velocityMiss * 1000) + ' mm/s');
    diagnostics += metric('check', format(v.miss) + ' m') + title('model')
      + metric('total', dv(a.departure + a.arrival)) + metric('low', km(a.height))
      + metric('kepler', format(a.miss) + ' m · ' + format(a.speedError * 1000) + ' mm/s');
    let body = '';
    if (model) {
      const vessel = model.vessel;
      const burn = a.flight?.status === 'reserve' || a.flight?.status === 'shortfall' ? a.flight : v;
      const used = expenditure(vessel, burn.departure, burn.arrival);
      if (burn !== v) summary += title('estimate') + metric('total', dv(burn.departure + burn.arrival));
      const capacity = vessel.propellant || 1;
      summary += '<div class="fuel">' + metric('needed', kg(used.used) + ' / ' + kg(vessel.propellant))
        + '<meter min="0" max="' + capacity + '" value="' + Math.min(capacity, used.used) + '" aria-label="' + word('needed') + '"></meter></div>';
      const duration = num(used.secondsA, 1) + ' s + ' + num(used.secondsB, 1) + ' s';
      if (!used.short) summary += metric('remaining',kg(used.remaining));
      if (used.short) summary += '<div class="warn">' + word('shortfall') + ' ' + kg(-used.remaining) + '</div>';
      else if (!model.finite && used.secondsA + used.secondsB > 0.05 * p.seconds) summary += warn('prolonged');
      if (real && v.powered) summary += metric('actualTime', duration);
      body = title('vehicle') + metric('mass', kg(vessel.mass)) + metric('needed', kg(used.used))
        + metric(used.short ? 'shortfall' : 'remaining',kg(used.short ? -used.remaining : used.remaining))
        + (used.short ? '' : metric(real && v.powered ? 'actualTime' : 'duration', duration))
        + metric('utc', model.utc)
        + row('EGM2008', model.degree === 20 ? '20 × 20' : 'J₂')
        + (model.moon || model.sun || model.radiation ? metric('ephemeris', 'JPL DE421') : '')
        + (model.drag && sources ? row('F10.7 / 81d / Ap', [sources.f107,sources.f107a,sources.ap].map(x => num(x)).join(' / ')) : '');
      if (sources?.held) summary += warn('held');
      else if (sources?.predicted) summary += warn('predicted');
      if (sources?.mixed) summary += warn('mixed');
    }
    if (v.height < 200000 && reason !== 'lowNote') summary += warn('thin');
    box('.metrics').innerHTML = summary;
    const vector = (z: Arc['v1']) => [z.x,z.y,z.z].map(x => num(x,6)).join('　');
    box('.inspection').innerHTML = '<section>' + diagnostics + '</section><section>' + title('time') + times
      + title('vectors') + '<div>GCRF · XYZ · m/s</div><div class="vector">A　' + vector(v.v1)
      + '<br>B　' + vector(v.v2) + '</div></section>' + (body ? '<section>' + body + '</section>' : '');
    return true;
  }
  return { cards, show, timing };
}
