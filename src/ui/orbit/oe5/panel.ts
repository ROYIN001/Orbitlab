import { runOrbitTool } from '../../../orbit/oe-tools-job';
import type { Transfer, TransferRequest } from '../../../orbit/oe-lambert';
import type { ForceSettings } from '../../../orbit/oe-flight';
import { R_EARTH, MU_EARTH } from '../../../physics/constants';
import type { lambertTitle } from './title';
import { labels, type Key, type Word } from './text';
import { clock, playback } from './playback';
import { output, error } from './results';
import { lambertIcon } from './icons';
import { initial, numberField, setup } from './settings';
import layout from './layout.html?raw';
import styles from './panel.css?inline';

type Lang = keyof typeof lambertTitle;
const presets = {
  one: [1200, 4500, 145, 22, 12900, 1],
  gentle: [400, 700, 120, 0, 1900, 0],
  air: [240, 325, 120, 0, 1800, 0],
  highArc: [1200, 35786, 140, 10, 17000, 0],
  many: [400, 700, 120, 0, 19400, 3],
  reverse: [400, 700, 120, 0, 3900, 0],
  tilted: [400, 700, 120, 32, 1900, 0],
  hohmann: [400, 700, 180, 0, Math.PI * Math.sqrt((R_EARTH + 550000) ** 3 / MU_EARTH), 0],
  underground: [400, 700, 120, 0, 1250, 0],
  early: [400, 700, 120, 0, 7800, 2],
  straight: [400, 700, 180, 0, 2800, 0],
  near: [400, 700, 179.999999, 90, 2800, 0],
};
const fields = [
  ['heightA','km',1,100000], ['heightB','km',1,100000], ['angle','°',0,360],
  ['tilt','°',0,180], ['time','s',1,2592000], ['turns','',0,10000],
] as const;
type Job = (p: TransferRequest, signal: AbortSignal, progress: (fraction: number) => void) => Promise<Transfer>;
interface Memory {
  model: ForceSettings; enhanced: boolean; preset: string; values: string[];
  long: boolean; usePlane: boolean; selected: number; time: number;
}

export function mount(root: HTMLElement, lang: Lang, closed: AbortSignal, title: string,
  job: Job = runOrbitTool, saved?: Memory) {
  const idx = { th: 0, en: 1, ru: 2 }[lang];
  const word: Word = key => labels[key][idx];
  const num = (x: number, digits = 2) =>
    (Math.abs(x) < .5 * 10 ** -digits ? 0 : x).toLocaleString(lang, { maximumFractionDigits: digits });
  const el = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
  root.innerHTML = layout;
  const style = document.createElement('style');
  style.textContent = styles;
  root.prepend(style);
  el('h2').textContent = title;
  for (const n of root.querySelectorAll<HTMLElement>('[data-k]')) n.textContent = word(n.dataset.k as Key);
  for (const n of root.querySelectorAll<HTMLElement>('[data-icon]')) n.innerHTML = lambertIcon(n.dataset.icon as Parameters<typeof lambertIcon>[0]);
  const preset = el<HTMLSelectElement>('[name=preset]'), form = el<HTMLFormElement>('.setup');
  for (const k of Object.keys(presets)) preset.add(new Option(word(k as Key), k));
  const custom = new Option(word('custom'), 'custom');
  custom.disabled = true;
  preset.add(custom);
  const inputs = fields.map(([key, unit, min, max]) => numberField(el('.fields'), key, word(key), unit, min, max));
  const plane = el<HTMLInputElement>('[name=plane]');
  const choices = (q: string) => Array.from(root.querySelectorAll<HTMLButtonElement>(q + ' button'));
  const ways = choices('.ways'), models = choices('.models');
  const results = el('.results'), notice = el('.notice'), settings = el<HTMLFormElement>('.settings');
  const timeline = playback(root, word, num), display = output(root, word, num);
  let long = false, active: AbortController | undefined, selected = 0;
  let model = saved?.model ?? initial, enhanced = saved?.enhanced ?? true;
  let last: TransferRequest | undefined, lastResult: Transfer | undefined;

  function edit(open: boolean) {
    // Move focus before collapsing the mobile controls. On wide screens
    // the edit toggle is hidden and the controls stay in place.
    if (!open && el('.controls').contains(document.activeElement)) el('.edit').focus();
    el('.edit').setAttribute('aria-expanded', String(open));
    form.classList.toggle('editing', open);
  }
  el('.edit').onclick = () => edit(!form.classList.contains('editing'));
  form.addEventListener('invalid', () => edit(true), true);
  const mode = () => enhanced ? (model.finite ? 2 : 1) : 0;
  function reflect() {
    models.forEach((b, i) => b.setAttribute('aria-pressed', String(i === mode())));
    const angle = inputs[2].valueAsNumber;
    const valid = inputs[2].validity.valid, arc = Math.min(angle, 360-angle);
    el('.choose-plane').hidden = angle !== 180;
    ways.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === +long));
      const key = angle === 180 ? i ? 'negative' : 'positive' : i ? 'long' : 'short';
      b.innerHTML = '<span>' + word(key) + '</span><small>' + (valid ? num(i ? 360-arc : arc, 6) + '°' : '—') + '</small>';
    });
    const time = inputs[4].valueAsNumber;
    inputs[4].title = inputs[4].validity.valid ? clock(time) : '';
  }
  function leaveNotice() {
    if (notice.contains(document.activeElement)) (el('.submit').offsetWidth ? el('.submit') : el('.edit')).focus();
  }
  function clear() {
    if (!closed.aborted) leaveNotice();
    active?.abort();
    active = undefined;
    timeline.cancel();
    last = lastResult = undefined;
    results.hidden = el('.contents').hidden = true;
    for (const q of ['.cards','.outcome small','.timing','.direction','.metrics','.inspection','.live']) el(q).replaceChildren();
    notice.hidden = false;
    notice.classList.remove('warn');
    notice.replaceChildren();
  }
  closed.addEventListener('abort', clear, { once: true });
  function changed() {
    clear();
    preset.value = 'custom';
    reflect();
    notice.textContent = word('edited');
  }
  inputs.forEach((input,i) => input.oninput = () => {
    if (i === 2) plane.checked = false;
    changed();
  });
  plane.onchange = changed;
  ways.forEach((b,i) => { b.onclick = () => { if (long !== !!i) { long = !!i; changed(); } }; });
  models.forEach((b,i) => { b.onclick = () => { if (mode() !== i) {
    enhanced = !!i;
    model = { ...model, finite: i === 2 };
    reflect();
    void solve(lastResult?.status === 'ok' ? selected : undefined, timeline.range.valueAsNumber);
  } }; });
  function warn(key: Key, detail?: string, action?: Key, fn?: () => void) {
    notice.hidden = false;
    notice.classList.add('warn');
    notice.innerHTML = '<b>' + word(key) + '</b>' + (detail ? '<p>' + detail + '</p>' : '');
    if (action && fn) {
      const b = document.createElement('button');
      b.textContent = word(action);
      b.onclick = fn;
      notice.append(b);
    }
  }
  function render(p: TransferRequest, r: Transfer, choice?: number, preserve = false) {
    if (r.status === 'no-unique-plane') {
      warn('plane', word('planeNote'), p.angle === 180 ? 'usePlane' : undefined,
        () => { plane.checked = true; changed(); void solve(); });
      return;
    }
    if (!('minimum' in r)) { warn('failed'); return; }
    results.hidden = false;
    if (r.status === 'below-minimum-time') {
      warn('early', word('below'), r.minimum <= 2592000 ? 'fixTime' : undefined, () => {
        inputs[4].value = String(Math.ceil(r.minimum));
        changed();
        void solve();
      });
      el('.results h3').textContent = word('time');
      el('.timing').innerHTML = display.timing(p,r);
      return;
    }
    const select = (i: number) => {
      selected = i;
      const arc = r.arcs[i];
      timeline.cancel();
      const ok = display.show(p, r, i);
      el('.contents').hidden = !ok;
      notice.classList.remove('warn');
      notice.replaceChildren();
      notice.hidden = ok;
      if (arc.flight && arc.flight.status !== 'corrected') {
        el('.contents').hidden = true;
        warn(error(arc) ?? 'failed', undefined, 'showIdeal', () => {
          enhanced = false;
          reflect();
          void solve(i,timeline.range.valueAsNumber);
        });
        if (['fuel','reserve','shortfall','overlap'].includes(arc.flight.status)) {
          const adjust = document.createElement('button');
          adjust.textContent = word('settings');
          adjust.onclick = () => { edit(true); el('.adjust').click(); };
          notice.append(adjust);
        }
      } else if (ok) {
        timeline.show(p, r.arcs, i, model.utc, select);
      } else if (arc.status === 'earth') warn('earth', word('earthNote'));
      else warn(arc.status === 'fast' ? 'fast' : 'failed');
    };
    display.cards(r.arcs, select);
    const best = r.arcs.findIndex(a => a.flight?.status === 'corrected');
    const first = best === -1 ? Math.max(0, r.arcs.findIndex(a => a.status === 'clear')) : best;
    select(choice !== undefined && r.arcs[choice] && (preserve || !error(r.arcs[choice])) ? choice : first);
  }
  async function solve(choice?: number, time = 5500) {
    clear();
    if (closed.aborted || !form.reportValidity()) return;
    edit(false);
    const [from,to,angle,tilt,seconds,turns] = inputs.map(i => i.valueAsNumber);
    const p: TransferRequest = { kind: 'lambert', from,to,angle,tilt,seconds,turns,way: long ? 'long' : 'short',
      model: enhanced ? model : undefined, usePlane: angle === 180 && plane.checked };
    active = new AbortController();
    const { signal } = active;
    notice.innerHTML = '<b>' + word('busy') + '</b><progress max="1" aria-label="' + word('busy') + '"></progress>'
      + '<button>' + word('cancel') + '</button>';
    const progress = el<HTMLProgressElement>('.notice progress');
    el('.notice button').onclick = () => { edit(true); clear(); notice.textContent = word('edited'); el('.submit').focus(); };
    try {
      const r = await job(p, signal, fraction => { if (!signal.aborted) progress.value = fraction; });
      if (signal.aborted) return;
      leaveNotice();
      active = undefined;
      last = p;
      lastResult = r;
      timeline.range.valueAsNumber = time;
      render(p, r, choice);
    } catch { if (!signal.aborted) { clear(); warn('failed'); } }
  }
  function load() {
    const values = presets[preset.value as keyof typeof presets];
    inputs.forEach((input,i) => { input.value = String(values[i]); });
    long = preset.value === 'reverse';
    plane.checked = preset.value === 'hohmann';
    reflect();
    void solve();
  }
  preset.onchange = load;
  form.onsubmit = e => { e.preventDefault(); void solve(); };
  el('.reset').onclick = () => { preset.value = 'one'; model = initial; enhanced = true; load(); };
  function showSettings(open: boolean) {
    settings.hidden = !open;
    el('.columns').hidden = el('.models').hidden = el('.technical').hidden = open;
    if (open) root.closest('dialog')?.scrollTo(0, 0);
    else el('.adjust').focus();
  }
  const populate = setup(settings, word, value => {
    model = value;
    enhanced = true;
    showSettings(false);
    reflect();
    void solve(lastResult?.status === 'ok' ? selected : undefined, timeline.range.valueAsNumber);
  });
  el('.adjust').onclick = () => {
    timeline.cancel();
    populate(model);
    showSettings(true);
    el('.settings input').focus();
  };
  function closeSettings() {
    showSettings(false);
    if (last && lastResult) render(last, lastResult, selected, true);
  }
  el('.cancel').onclick = closeSettings;
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !settings.hidden) { e.preventDefault(); closeSettings(); }
  }, { signal: closed });
  if (saved) {
    preset.value = saved.preset;
    inputs.forEach((input,i) => { input.value = saved.values[i]; });
    long = saved.long;
    plane.checked = saved.usePlane;
    reflect();
    void solve(saved.selected,saved.time);
  } else load();
  return (): Memory => ({ model, enhanced, preset: preset.value, long, usePlane: plane.checked,
    values: inputs.map(input => input.value), selected, time: timeline.range.valueAsNumber });
}
