import type { ForceSettings } from '../../../orbit/oe-flight';
import { VESSEL_BOUNDS, type Vessel } from '../../../orbit/oe-vessel';
import type { Word } from './text';

export const initial: ForceSettings = {
  finite: false, utc: '2025-03-20T00:00:00Z', degree: 20, drag: true, sun: true, moon: true, radiation: true, activity: 'daily',
  vessel: { mass: 1000, propellant: 750, area: 4, cd: 2.2, cr: 1.3, isp: 450, thrust: 5000 },
};

export function numberField(parent: HTMLElement, name: string, title: string, unit: string, min: number, max: number) {
  const label = document.createElement('label');
  label.innerHTML = '<span></span><div><input required type="number"><small></small></div>';
  label.firstChild!.textContent = title;
  label.querySelector('small')!.textContent = unit;
  const input = label.querySelector('input')!;
  Object.assign(input, { name, min, max, step: name === 'turns' ? '1' : 'any' });
  parent.append(label);
  return input;
}

const units = { mass: 'kg', propellant: 'kg', isp: 's', thrust: 'N', area: 'm²', cd: '', cr: '' };
const keys = Object.keys(units) as (keyof Vessel)[];
const flags = ['sun','moon','drag','radiation','finite'] as const;

export function setup(form: HTMLFormElement, word: Word, apply: (m: ForceSettings) => void) {
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const solar = form.querySelector<HTMLSelectElement>('[name=activity]')!;
  for (const k of ['daily','low','moderate','high'] as const)
    solar.add(new Option(word(k === 'low' ? 'quiet' : k), k));
  for (const k of flags) {
    const row = document.createElement('label');
    row.innerHTML = '<input type="checkbox" name="' + k + '"><span>' + word(k) + (k === 'drag' ? ' · NRLMSISE-00' : '') + '</span>';
    form.querySelector(k === 'finite' ? '.finite' : '.switches')!.append(row);
  }
  for (const k of keys) {
    const { min, max } = VESSEL_BOUNDS[k];
    const label = k === 'cd' ? 'Cᴅ' : k === 'cr' ? 'Cʀ' : word(k);
    numberField(form.querySelector('.craft')!, k, label, units[k], min, max);
  }

  function constraints() {
    field('propellant').setCustomValidity(field('propellant').valueAsNumber > field('mass').valueAsNumber - 1 ? word('massError') : '');
    solar.disabled = field('cd').disabled = !field('drag').checked;
    field('cr').disabled = !field('radiation').checked;
    field('area').disabled = field('cd').disabled && field('cr').disabled;
  }
  form.oninput = constraints;
  form.onsubmit = e => {
    e.preventDefault();
    const vessel = { ...initial.vessel };
    for (const k of keys) vessel[k] = field(k).disabled ? saved.vessel[k] : field(k).valueAsNumber;
    const time = field('utc').value;
    const m: ForceSettings = {
      ...saved, vessel, activity: solar.value as ForceSettings['activity'], degree: Number(field('degree').value) as 2 | 20,
      utc: time + (time.length === 16 ? ':00Z' : 'Z'),
    };
    for (const k of flags) m[k] = field(k).checked;
    apply(m);
  };
  let saved = initial;
  return (m: ForceSettings) => {
    saved = m;
    for (const k of keys) field(k).value = String(m.vessel[k]);
    for (const k of flags) field(k).checked = m[k];
    field('degree').value = String(m.degree);
    field('utc').value = m.utc.slice(0, -1);
    solar.value = m.activity;
    constraints();
  };
}
