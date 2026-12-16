import { DEG, R_EARTH } from '../../../physics/constants';
import { SATELLITES } from '../../../data/satellites';
import { craftProblem, CRAFT_LIMITS, defaultCraft, type Craft } from '../../../orbit/budget';
import { isPlan, circularizeAtApogee, hohmann } from '../../../orbit/maneuvers';
import { presetOrbit } from '../../../orbit/presets';
import { isBound } from '../../../orbit/kepler';
import { loadPlannerJobs } from './runner';
import type { FiniteRequest } from '../../../orbit/oe-finite';
import { slot, type FiniteContext, type Language } from './title';
import { labels, type Key, type Word } from './text';
import { displayFlight } from './result';
import layout from './layout.html?raw';
import styles from './panel.css?inline';

const examples = ['geo3','geo2','geo1','best','hohmann'] as const;
const units = { mass: 'kg', propellant: 'kg', isp: 's', thrust: 'N' };
const fields = Object.keys(units) as (keyof Craft)[];
function comsat(): Craft {
  const { mass, propulsion } = SATELLITES.find(s => s.id === 'comsat')!;
  return { mass, propellant: mass*propulsion!.propellantFraction, isp: propulsion!.isp, thrust: propulsion!.thrust };
}

export function mount(root: HTMLElement, lang: Language, closed: AbortSignal, title: string, context: FiniteContext) {
  const w: Word = k => labels[k][slot[lang]];
  const formats = new Map<number,Intl.NumberFormat>();
  const fmt = (x: number, precision = 2) => {
    if (!formats.has(precision)) formats.set(precision,new Intl.NumberFormat(lang,{ maximumFractionDigits:precision }));
    return formats.get(precision)!.format(Math.abs(x) < .5*10**-precision ? 0 : x);
  };
  root.innerHTML = layout;
  const css = document.createElement('style');
  css.textContent = styles;
  root.prepend(css);
  const el = <T extends HTMLElement = HTMLElement>(q: string) => root.querySelector<T>(q)!;
  el('h2').textContent = title;
  for (const n of root.querySelectorAll<HTMLElement>('[data-k]')) n.textContent = w(n.dataset.k as Key);
  const pick = el<HTMLSelectElement>('#oe4-example'), j2 = el<HTMLInputElement>('#oe4-j2');
  const run = el<HTMLButtonElement>('#oe4-run'), apply = el<HTMLButtonElement>('#oe4-apply');
  const result = el('.right'), footer = el('footer'), notice = el('#oe4-notice');
  pick.setAttribute('aria-label',w('pick'));
  if (context.selected) pick.add(new Option(w('current'), 'current'));
  for (const key of examples) pick.add(new Option(w(key),key));
  const inputs = new Map<keyof Craft,HTMLInputElement>();
  for (const key of fields) {
    const label = document.createElement('label'), box = document.createElement('span');
    const unit = document.createElement('em'), input = document.createElement('input');
    unit.textContent = units[key];
    box.className = 'in';
    input.type = 'number';
    input.name = key;
    input.step = 'any';
    input.required = true;
    input.autocomplete = 'off';
    input.min = String(CRAFT_LIMITS[key].min);
    input.max = String(CRAFT_LIMITS[key].max);
    input.oninput = () => invalidate('edited');
    box.append(input,unit);
    label.append(w(key === 'propellant' ? 'prop' : key),box);
    el('.fields').append(label);
    inputs.set(key,input);
  }
  let pending: AbortController | null = null;
  let exampleJ2 = context.j2;
  const active = () => pick.value === 'current';
  const unavailable = () => active() && !context.plan?.burns.length;
  function invalidate(key: Key) {
    pending?.abort();
    pending = null;
    apply.onclick = null;
    apply.disabled = true;
    el<HTMLInputElement>('#oe4-slider').oninput = null;
    result.hidden = footer.hidden = true;
    notice.hidden = false;
    notice.textContent = w(key);
    el('#oe4-orientation').textContent = '';
    run.textContent = w('run')+' →';
    run.disabled = unavailable();
  }
  function load() {
    const current = active(), geo = pick.value.startsWith('geo');
    const c = current ? context.craft : geo ? comsat() : defaultCraft();
    j2.disabled = current;
    j2.checked = current ? context.j2 : exampleJ2;
    j2.title = current ? w('activeJ2') : '';
    el('#oe4-desc').textContent = current ? context.planName : w(geo?'geoDesc':pick.value==='best'?'bestDesc':'leoDesc');
    el('#oe4-source').textContent = current ? w(context.locked?'handoff':'custom') : '';
    for (const [key,input] of inputs) {
      // The 10 kg minimum applies to a new craft. Fuel already spent
      // can leave an existing craft below it on the next maneuver.
      input.min = String(current && key === 'mass' ? Math.min(CRAFT_LIMITS.mass.min,c.mass) : CRAFT_LIMITS[key].min);
      input.value = String(c[key]);
      input.readOnly = current && context.locked;
      input.disabled = unavailable();
    }
    const kind = current ? context.plan?.kind : geo ? 'circularizeApogee' : pick.value==='best' ? 'rendezvous' : 'hohmann';
    const split = current ? (context.plan?.burns.length ?? 0)>1 : pick.value!=='geo1';
    el('#oe4-mode').textContent = unavailable() ? '' : w(kind==='rendezvous'?'meet':kind==='circularizeApogee'&&split?'circle':'replay');
    void calculate();
  }

  async function calculate() {
    const current = active(), name = pick.value, enabled = j2.checked;
    el('#oe4-model').textContent = 'Cowell · '+(enabled ? 'J2' : w('body'))+' · GCRF';
    if (unavailable()) return invalidate('noPlan');
    const craft = { ...context.craft };
    for (const [key,input] of inputs) {
      // Imported engines can lie outside the editable template bounds.
      // Keep their source values, irrespective of form validation.
      if (current && context.locked) continue;
      if (!input.validity.valid || (key === 'mass' && input.valueAsNumber < CRAFT_LIMITS.mass.min &&
          !(current && input.valueAsNumber === context.craft.mass))) return invalidate('invalid');
      craft[key] = input.valueAsNumber;
    }
    if (craftProblem(craft) || (!(current && context.locked) && craft.mass-craft.propellant < 1)) return invalidate('invalid');
    invalidate('busy');
    const job = pending = new AbortController();
    const stale = () => closed.aborted || pending !== job;
    const progress = (fraction: number) => {
      if (!stale()) notice.textContent = w('busy')+' '+Math.round(100*fraction)+'%';
    };
    run.textContent = w('cancel');
    try {
      const { runOrbitTool } = await loadPlannerJobs();
      if (stale()) return;
      let plan = context.plan, target = current ? context.target : undefined;
      if (!current) {
        const chaser = { a:R_EARTH+400000, e:0, i:51.6*DEG, raan:0, argp:0, m0:0, jd0:context.epoch };
        if (name==='best') {
          target = { ...chaser, a:R_EARTH+800000, i:52.6*DEG, raan:2*DEG, m0:-6*DEG };
          const r = await runOrbitTool({ kind:'rendezvous', chaser, target, j2:enabled, start:0,
            dep:600, tof:2800, search:'best' }, job.signal,x => progress(.6*x));
          if (stale()) return;
          if (!isPlan(r.plan)) return invalidate('unresolved');
          plan = r.plan;
        } else {
          const seed = name === 'hohmann' ? hohmann(chaser,0,800000,enabled)
            : circularizeAtApogee(presetOrbit('gto',context.epoch),0,Number(name.slice(-1)),enabled);
          if (!isPlan(seed)) return invalidate('noPlan');
          plan = seed;
        }
      }
      if (!plan) return invalidate('noPlan');
      const request: FiniteRequest = { kind:'finite', plan, target, craft, j2:enabled, planStart:current ? context.planStart : 0 };
      const f = await runOrbitTool(request,job.signal,x => progress(name==='best' ? .6+.4*x : x));
      if (stale()) return;
      if (f.status !== 'ok') return invalidate(f.status);
      displayFlight(root,request,f,w,fmt);
      const bound = isBound(f.final);
      el('#oe4-confirm').textContent = bound ? w('confirm')+(current?'':' '+w('manualCraft')) : w('open');
      run.textContent = w('run')+' →';
      notice.hidden = true;
      result.hidden = footer.hidden = false;
      apply.disabled = !bound;
      pending = null;
      apply.onclick = () => {
        if (closed.aborted || apply.disabled || pending) return;
        apply.disabled = true;
        if (context.apply(f,craft,enabled,current)) root.closest('dialog')?.close();
        else invalidate('edited');
      };
    } catch { if (!stale()) invalidate('failed'); }
  }

  run.onclick = () => pending ? invalidate('stopped') : void calculate();
  pick.onchange = load;
  j2.onchange = () => { exampleJ2 = j2.checked; void calculate(); };
  closed.addEventListener('abort', () => invalidate('stopped'), { once:true });
  load();
}
