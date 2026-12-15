import { runOrbitTool } from '../../../orbit/oe-tools-job';
import { limits, type RelativeRequest } from '../../../orbit/oe-relative-data';
import { playback } from './playback';
import { axes } from './plot';
import { labels, type Key, type Word } from './text';
import type { relativeTitle } from './title';
import layout from './layout.html?raw';
import styles from './panel.css?inline';

export const examples = {
  loop: [400,0,0,1, 100,50,55, .028,-.2263,.049],
  drift: [400,0,0,1, 10,0,0, 0,0,0],
  far: [400,0,0,1, 1000,0,0, 0,0,0],
  ellipse: [400,.1,0,1, 10,0,0, 0,0,0],
  tilted: [1200,.35,135,2, -90,150,300, -.25,.038,.09],
};

export function mount(root: HTMLElement, lang: keyof typeof relativeTitle, closed: AbortSignal, title: string) {
  const language = { th: 0, en: 1, ru: 2 }[lang];
  const word: Word = k => labels[k][language];
  const formats = new Map<number,Intl.NumberFormat>();
  const fmt = (x: number, precision = 2) => {
    if (!formats.has(precision)) formats.set(precision,new Intl.NumberFormat(lang,{ maximumFractionDigits: precision }));
    return formats.get(precision)!.format(Math.abs(x) < .5*10**-precision ? 0 : x);
  };
  root.innerHTML = layout;
  const css = document.createElement('style');
  css.textContent = styles;
  root.prepend(css);
  const el = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
  el('h2').textContent = title;
  for (const n of root.querySelectorAll<HTMLElement>('[data-k]')) n.textContent = word(n.dataset.k as Key);
  const preset = el<HTMLSelectElement>('[name=preset]'), edit = el('.edit'), form = el<HTMLFormElement>('form');
  preset.setAttribute('aria-label', word('example'));
  for (const key of Object.keys(examples)) preset.add(new Option(word(key as Key), key));
  const custom = new Option(word('custom'),'custom');
  custom.disabled = true;
  preset.add(custom);
  const controls: HTMLInputElement[] = [];
  function field(key: keyof typeof limits, name: string, unit: string, index: number, axis?: string) {
    const label = document.createElement('label');
    const [min,max] = limits[key];
    const input = document.createElement('input');
    const text = (axis ? axis + ' · ' : '') + word(key);
    input.setAttribute('aria-label', text + (unit ? ' · ' + unit : ''));
    input.title = text + ' (' + min + ' … ' + max + ' ' + unit + ')';
    Object.assign(input,{ name, type: 'number', required: true, min, max, step: key === 'turns' ? '.25' : 'any' });
    controls[index] = input;
    if (!axis) {
      const caption = document.createElement('span');
      caption.textContent = text;
      label.append(caption);
    }
    label.append(input);
    if (!axis && unit) {
      const u = document.createElement('small');
      u.textContent = unit;
      label.append(u);
    }
    el(axis ? '.initial' : '.reference').append(label);
  }
  field('perigee','perigee','km',0);
  field('e','e','',1);
  field('anomaly','anomaly','°',2);
  field('turns','turns','',3);
  axes.forEach((key,i) => {
    const label = document.createElement('span'), a = 'RSW'[i];
    label.textContent = a + ' · ' + word(key);
    el('.initial').append(label);
    field('position',a,'m',4+i,label.textContent);
    field('rate','v'+a,'m/s',7+i,label.textContent);
  });

  const view = playback(root,word,fmt), notice = el('.notice');
  let job: AbortController | undefined;
  function expand(open: boolean) {
    if (!open && edit.offsetWidth && form.contains(document.activeElement)) edit.focus();
    form.classList.toggle('editing',open);
    edit.setAttribute('aria-expanded',String(open));
  }
  function stop() {
    job?.abort();
    job = undefined;
    view.clear();
    if (notice.contains(document.activeElement) && !closed.aborted) (edit.offsetWidth ? edit : el('.submit')).focus();
    notice.replaceChildren();
    notice.hidden = false;
  }
  function message(key: Key) {
    stop();
    notice.textContent = word(key);
    expand(true);
  }
  async function solve() {
    stop();
    if (closed.aborted || !form.reportValidity()) return;
    expand(false);
    const [perigee,e,anomaly,turns,x,y,z,vx,vy,vz] = controls.map(n => n.valueAsNumber);
    const p: RelativeRequest = { kind:'relative', perigee,e,anomaly,turns,initial:[x,y,z,vx,vy,vz] };
    job = new AbortController();
    const { signal } = job;
    const cancel = document.createElement('button');
    cancel.textContent = word('cancel');
    cancel.onclick = () => { message('edited'); el('.submit').focus(); };
    notice.append(word('busy'),cancel);
    try {
      const result = await runOrbitTool(p,signal);
      if (signal.aborted) return;
      job = undefined;
      if (result.status !== 'ok') { message(result.status); return; }
      stop();
      notice.hidden = true;
      view.show(p,result);
    } catch { if (!signal.aborted) message('failed'); }
  }
  function load() {
    const values = examples[preset.value as keyof typeof examples];
    controls.forEach((input,i) => input.valueAsNumber = values[i]);
    void solve();
  }
  preset.onchange = load;
  el('.reset').title = word('reset');
  el('.reset').setAttribute('aria-label', word('reset'));
  el('.reset').onclick = () => { preset.value = 'loop'; load(); };
  edit.onclick = () => { view.pause(); expand(!form.classList.contains('editing')); };
  form.oninput = () => { preset.value = 'custom'; message('edited'); };
  form.addEventListener('invalid', () => expand(true),true);
  form.onsubmit = e => { e.preventDefault(); void solve(); };
  document.addEventListener('visibilitychange',view.pause,{signal:closed});
  closed.addEventListener('abort',stop,{ once:true });
  load();
}
