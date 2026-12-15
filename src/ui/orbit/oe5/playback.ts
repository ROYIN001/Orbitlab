import type { Arc, TransferRequest } from '../../../orbit/oe-lambert';
import { expenditure } from '../../../orbit/oe-vessel';
import { lambertIcon } from './icons';
import { plot } from './plot';
import type { Word, Num } from './text';

export function clock(t: number) {
  const s = Math.floor(t);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
}

/** One explicitly started playback. Pauses on manual input, tab switch,
 * branch change or dismissal. No background timer or automatic loop. */
export function playback(root: HTMLElement, word: Word, num: Num) {
  const el = (sel: string) => root.querySelector<HTMLElement>(sel)!;
  const range = el('.rail input') as HTMLInputElement;
  const play = el('.play');
  const start = el('.marks button'), end = el('.marks button:last-child');
  const duration = el('.elapsed'), altitude = el('.altitude'), speed = el('.speed');
  range.setAttribute('aria-label', word('elapsed'));
  let frame = 0;
  let active: AbortController | undefined;
  function cancel() {
    cancelAnimationFrame(frame);
    active?.abort();
    active = undefined;
    el('.plot').replaceChildren();
    el('.legend').replaceChildren();
  }
  function show(p: TransferRequest, arcs: Arc[], selected: number, utc: string, select: (i: number) => void) {
    cancel();
    active = new AbortController();
    const { signal } = active;
    const locate = plot(el('.plot'), p, arcs, selected, utc);
    const f = arcs[selected].flight;
    const powered = f?.status === 'corrected' && f.powered;
    const phases = el('.phases');
    phases.hidden = !powered;
    if (powered) {
      phases.style.setProperty('--from', powered.secondsA / p.seconds * 100 + '%');
      phases.style.setProperty('--until', (1 - powered.secondsB / p.seconds) * 100 + '%');
      phases.title = word('actualTime') + ' ' + num(powered.secondsA) + ' s + ' + num(powered.secondsB) + ' s';
    }
    const branch = (i: number) => word(arcs.length === 1 ? 'single' : i ? 'right' : 'left');
    const other = arcs[1-selected];
    const compared = other?.status === 'clear' && (!p.model ||
      (arcs[selected].flight?.status === 'corrected' && other.flight?.status === 'corrected'));
    const status = el('.phase');
    status.hidden = !powered;
    const legend = el('.legend');
    for (const i of compared ? [0,1] : [selected]) {
      const item = document.createElement(compared ? 'button' : 'span');
      item.className = (i ? 'iris' : 'sea') + (i !== selected ? ' dashed' : '');
      item.textContent = branch(i);
      if (compared) {
        item.setAttribute('aria-pressed', String(i === selected));
        item.onclick = () => {
          select(i);
          legend.querySelectorAll('button')[i].focus({preventScroll:true});
        };
      }
      legend.append(item);
    }
    const ship = p.model?.vessel;
    const flow = ship ? expenditure(ship, 0, 0).flow : 0;
    const update = (playing = false, t = range.valueAsNumber / 10000 * p.seconds) => {
      const at = locate(t, playing);
      if (powered && ship) {
        const ignition = p.seconds - powered.secondsB;
        const side = t < powered.secondsA ? 'A' : t >= ignition && t < p.seconds ? 'B' : '';
        const used = flow * (Math.min(t, powered.secondsA) + Math.max(0,t - ignition));
        const phase = side ? word('burn') + ' ' + side : t >= p.seconds ? word('end') : word('coast');
        status.textContent = phase + '　·　' + word('currentMass') + ' ' + num(ship.mass-used,1) + ' kg';
      }
      duration.textContent = clock(t);
      duration.title = num(t, 3) + ' s';
      altitude.textContent = num(at.height) + ' km';
      speed.textContent = num(at.speed, 3) + ' km/s';
      range.style.setProperty('--pos', range.valueAsNumber / 100 + '%');
      const text = [duration.title, altitude.textContent, speed.textContent];
      if (powered) text.push(status.textContent);
      range.setAttribute('aria-valuetext', text.join(' · '));
    };
    function button(on: boolean) {
      play.innerHTML = lambertIcon(on ? 'pause' : 'play');
      play.setAttribute('aria-label', word(on ? 'pause' : 'play'));
      play.title = word(on ? 'pause' : 'play');
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      button(false);
      update();
    }
    const jump = (v: number) => { range.valueAsNumber = v; stop(); };
    if (powered) {
      // Very short burns can fit between two slider ticks. A direct jump
      // uses the exact phase midpoint for both the marker and the readings.
      const phaseButton = (name: string, t: number, seconds: number) => {
        if (!seconds) return;
        const item = document.createElement('button');
        item.className = 'engine';
        item.textContent = word('burn') + ' ' + name;
        item.title = word('midBurn') + ' · ' + num(seconds, 2) + ' s';
        item.onclick = () => {
          cancelAnimationFrame(frame);
          frame = 0;
          button(false);
          range.valueAsNumber = t / p.seconds * 10000;
          update(false,t);
        };
        legend.append(item);
      };
      phaseButton('A',powered.secondsA / 2,powered.secondsA);
      phaseButton('B',p.seconds - powered.secondsB / 2,powered.secondsB);
    }
    start.textContent = 'A　00:00';
    end.textContent = clock(p.seconds) + '　B';
    start.setAttribute('aria-label', start.textContent + ' · ' + word('start'));
    end.setAttribute('aria-label', end.textContent + ' · ' + word('end'));
    start.addEventListener('click', () => jump(0), { signal });
    end.addEventListener('click', () => jump(10000), { signal });
    range.addEventListener('input', stop, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden && frame) stop(); }, { signal });
    play.addEventListener('click', () => {
      if (frame) { stop(); return; }
      const begin = performance.now(), old = range.valueAsNumber === 10000 ? 0 : range.valueAsNumber;
      const span = 14000 + Math.min(p.turns, 8) * 5000;
      const tick = (now: number) => {
        range.valueAsNumber = Math.min(10000, old + 10000 * Math.max(0, now - begin) / span);
        if (range.valueAsNumber === 10000) { stop(); return; }
        update(true);
        frame = requestAnimationFrame(tick);
      };
      button(true);
      frame = requestAnimationFrame(tick);
    }, { signal });
    button(false);
    update();
  }
  return { show, cancel, range };
}
