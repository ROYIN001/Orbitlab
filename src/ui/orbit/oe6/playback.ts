import type { History, RelativeRequest } from '../../../orbit/oe-relative-data';
import { axes, distance, history, projection, timeScale, type Format, type Model } from './plot';
import type { Word } from './text';

function clock(t: number) {
  const s = Math.round(t);
  return [Math.floor(s/3600), Math.floor(s/60)%60, s%60].map(n => String(n).padStart(2,'0')).join(':');
}

export function playback(root: HTMLElement, word: Word, fmt: Format) {
  const el = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
  const track = el('.track'), table = el('tbody'), marks = el('.marks'), play = el('.play');
  const range = root.querySelector<HTMLInputElement>('[type=range]')!;
  range.setAttribute('aria-label', word('elapsed'));
  track.setAttribute('role','img');
  const group = (name: string, label: string) => {
    const g = el('.' + name);
    g.setAttribute('role','group');
    g.setAttribute('aria-label', label);
    return Array.from(g.querySelectorAll('button'));
  };
  const models = group('models', word('model')), planes = group('planes', word('plane'));
  const plots = axes.map((key,i) => {
    const graph = document.createElement('div');
    graph.innerHTML = '<div><span></span><b></b></div><div class="history"></div>';
    graph.querySelector('span')!.textContent = 'RSW'[i] + ' · ' + word(key);
    el('.graphs').append(graph);
    return graph.lastElementChild as HTMLElement;
  });
  const timeline = document.createElement('div');
  timeline.className = 'timeaxis';
  el('.graphs').append(timeline);
  const peak = el('.peak');
  const label = (n: HTMLElement, text: string) => { n.title = text; n.setAttribute('aria-label', text); };
  let frame = 0, observer: ResizeObserver | undefined;
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    label(play,word('play'));
    el('.play path').setAttribute('d','M6 3l15 9-15 9z');
  }
  function clear() {
    pause();
    observer?.disconnect();
    observer = undefined;
    el('.contents').hidden = true;
    el('.live').textContent = '';
    timeline.replaceChildren();
    for (const n of [track,...plots,marks,table]) { n.replaceChildren(); n.onpointerdown = null; }
    for (const n of [...planes,...models,peak,play]) n.onclick = null;
    range.oninput = null;
    el('.readout').ontoggle = null;
  }

  function show(p: RelativeRequest, { rows, period }: History) {
    const last = rows.length - 1;
    let model: Model = p.e ? 'ya' : 'cw', plane = 0, current = 180, max = 0, error: number[] = [];
    let cursors: ((i: number) => void)[] = [];
    range.max = String(last);
    el('.period').textContent = 'T = ' + fmt(period/60,2) + ' min';
    el('.period').title = word('period') + ' · ' + fmt(period,3) + ' s';
    timeline.innerHTML = [0,p.turns/2,p.turns].map(t => '<span>' + fmt(t,3) + ' T</span>').join('');
    el('.contents').hidden = false;
    el('.models').hidden = !p.e;
    el('.legend b').hidden = !!p.e;
    const metric = (v: number) => v < .001 ? '< 1 mm' : distance(v,fmt);
    function read(i: number) {
      current = i;
      const r = rows[i], pos = r.exact;
      range.valueAsNumber = i;
      el('time').textContent = clock(r.t);
      range.setAttribute('aria-valuetext', fmt(r.t,2) + ' s');
      el('.range').textContent = distance(Math.hypot(pos[0],pos[1],pos[2]),fmt);
      el('.difference').textContent = metric(error[i]);
      for (const move of cursors) move(i);
      if (el<HTMLDetailsElement>('.readout').open) {
        table.innerHTML = pos.map((x,j) => '<tr><th scope="row">' + 'RSW'[j%3] + (j < 3 ? ' · m' : ' · m/s') +
          '</th><td>' + fmt(x,j < 3 ? 3 : 6) + '</td><td>' + fmt(r[model][j], j < 3 ? 3 : 6) + '</td></tr>').join('');
      }
    }
    function seek(i: number) { pause(); read(i); }
    function draw() {
      if (!track.clientWidth) return;
      const scale = timeScale(rows,model,timeline);
      cursors = [projection(track,rows,model,plane,fmt,word),
        ...plots.map((graph,j) => history(graph,rows,model,j,fmt,seek,scale))];
      read(current);
    }
    function change() {
      pause();
      planes.forEach((b,j) => b.setAttribute('aria-pressed',String(j === plane)));
      models.forEach((b,j) => b.setAttribute('aria-pressed',String(j === (model === 'ya' ? 0 : 1))));
      el('.caution').hidden = !p.e || model === 'ya';
      el('thead th:last-child').textContent = model.toUpperCase();
      error = rows.map(r => Math.hypot(r.exact[0]-r[model][0],r.exact[1]-r[model][1],r.exact[2]-r[model][2]));
      max = error.reduce((k,v,i) => v > error[k] ? i : k,0);
      const value = metric(error[max]);
      el('.peak strong').textContent = value;
      label(peak, word('peak') + ' ' + value + ' · ' + word('jump') + ' ' + clock(rows[max].t));
      el('.live').textContent = model.toUpperCase() + ' · ' + word('peak') + ' ' + value;
      draw();
    }
    for (let k=0; k<=4; k++) {
      const i = last*k/4, b = document.createElement('button');
      b.textContent = fmt(k*p.turns/4,4) + ' T';
      label(b, b.textContent + ' · ' + clock(rows[i].t));
      b.onclick = () => seek(i);
      marks.append(b);
    }
    models.forEach((b,j) => b.onclick = () => { model = j ? 'cw' : 'ya'; change(); });
    planes.forEach((b,j) => b.onclick = () => { plane = j; change(); });
    peak.onclick = () => seek(max);
    range.oninput = () => seek(range.valueAsNumber);
    el('.readout').ontoggle = () => read(current);
    play.onclick = () => {
      if (frame) { pause(); return; }
      if (current === last) read(0);
      const start = performance.now(), from = current;
      const advance = (now: number) => {
        read(Math.min(last, from + Math.floor(Math.max(0,now-start)*.06)));
        if (current < last) frame = requestAnimationFrame(advance);
        else pause();
      };
      frame = requestAnimationFrame(advance);
      el('.play path').setAttribute('d','M5 4h5v16H5zM14 4h5v16h-5z');
      label(play,word('pause'));
    };
    change();
    observer = new ResizeObserver(draw);
    observer.observe(track);
    observer.observe(plots[0]);
  }
  return { show, clear, pause };
}
