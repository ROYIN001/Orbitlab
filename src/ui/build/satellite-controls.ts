/**
 * The satellite builder's controls (roadmap D06; Phase 4 map §2.7, track
 * B): a number box for each field of `SATELLITE_FIELDS`
 * (src/design/satellite-model.ts) in the units it is shown in, the menus and
 * switches a design has, and the mark each figure carries — sourced (with
 * where from), an estimate, or yours (Principle 4). Shared by the Explore
 * level's satellite designer and the Engineer level's bench, over the one
 * `SatelliteWorkspace`.
 *
 * A box moves the design, not the controls: typing never rebuilds the box
 * being typed in (the explore-level.ts rule), and the marks and a
 * sun-synchronous orbit's inclination are brought up to date in place
 * (`refreshControls`).
 */
import { getLang, t } from '../../i18n';
import {
  DIFFRACTION_WAVELENGTH, SHOWN, fieldOrigin, ssoInclinationDeg, todayDesignDate, valueAt, withCamera, withChoice, withEngine, withSso, withValue, type SatelliteField,
} from '../../design/satellite-model';
import { typedText } from '../../design/number-entry';
import { lossIsRules } from '../../design/satellite-array';
import type { SatelliteDesign } from '../../design/satellite-spec';
import type { ArrayMount } from '../../orbit/satellite-cores';
import { STATIONS } from '../../orbit/applications-setup';
import { STATION_KEY } from '../orbit/applications-panel';
import { button, el } from '../orbit/dom';
import { field, numberBox, select } from './explore-level';
import { fieldUnitText } from './satellite-text';
import type { SatelliteWorkspace } from './satellite-workspace';

const ORIGIN_KEY = { sourced: 'build.sat.origin.sourced', estimate: 'build.stat.estimate', yours: 'build.sat.origin.yours' } as const;

/** The mark beside a field's name: where its number comes from, the source in its title and, on a phone, in the group's source list. */
export function originTag(design: SatelliteDesign, path: string): HTMLElement {
  const o = fieldOrigin(design, path);
  const tag = el('em', `bsat-origin bsat-origin-${o.kind}`, t(ORIGIN_KEY[o.kind]));
  tag.dataset.origin = path;
  if (o.kind !== 'yours' && o.source) tag.title = o.source;
  return tag;
}

/** The two losses the rule works out: an estimate of ten digits reads as if it were known that well. */
const WORKED_OUT = new Set(['power.Id', 'power.degPerYear']);
/** What a box shows of a value: four digits of a loss the rule worked out (the design keeps them all), and all of a number the student typed. */
const shownValue = (d: SatelliteDesign, path: string, shown: number): number =>
  (WORKED_OUT.has(path) && fieldOrigin(d, path).kind !== 'yours' ? Number(shown.toPrecision(4)) : shown);

/** A number field: its name and mark, the box in the units shown, and the unit. */
export function numberField(ws: SatelliteWorkspace, f: SatelliteField, keyPrefix: string): HTMLElement {
  const d = ws.design;
  const v = valueAt(d, f.path);
  const scale = SHOWN[f.unit];
  const box = numberBox(`${keyPrefix}${f.path}`, typeof v === 'number' ? v : Number.NaN, {
    rawScope: `satellite:${d.id}`, min: f.min * scale, max: f.max * scale, step: f.step, show: (x) => shownValue(d, f.path, x * scale), read: (n) => n / scale,
  }, (next) => ws.change(withValue(ws.design, f.path, f.integer && Number.isFinite(next) ? Math.round(next) : next)));
  box.dataset.path = f.path;
  // a node the design does not fix is flown at 0 (`designOrbit`): the empty box says so
  if (f.path === 'orbit.raan' && v === undefined) box.placeholder = '0';
  // a camera that gives no wavelength is read at 550 nm (an estimate, `cameraWavelength`): the empty box says so
  if (f.path === 'payload.wavelength' && v === undefined) box.placeholder = typedText(DIFFRACTION_WAVELENGTH * SHOWN.um, getLang());
  if (f.path === 'orbit.inclination') box.disabled = inclinationFollows(d);
  // T01: a part a design lesson fixes is shown, greyed out and marked
  if (ws.locked(f.path)) box.disabled = true;
  const unit = fieldUnitText(f.unit);
  const row = el('span', 'bx-with-unit');
  row.append(box);
  if (unit) row.append(el('span', 'bx-unit', unit));
  const label = field(t(f.key), row, 'bx-field bsat-field');
  label.querySelector('.bx-field-name')!.append(' ', originTag(d, f.path));
  lockTag(ws, f.path, label);
  return label;
}

/** T01: the mark on a part a design lesson fixes (`SatelliteWorkspace.locked`), after its name. */
function lockTag(ws: SatelliteWorkspace, path: string, label: HTMLElement): void {
  if (!ws.locked(path)) return;
  label.classList.add('bsat-locked');
  label.querySelector('.bx-field-name, span')?.append(' ', el('em', 'bsat-lock', `🔒 ${t('lesson.design.lockedTag')}`));
}

/** A switch (sun-synchronous, has an engine, has a camera); `locked` greys it out (a design lesson fixes it, T01). */
export function toggle(key: string, labelKey: string, on: boolean, onChange: (on: boolean) => void, noteKey?: string, locked = false): HTMLElement {
  const label = el('label', 'bx-check bsat-toggle');
  const input = el('input');
  input.type = 'checkbox';
  input.checked = on;
  input.disabled = locked;
  input.dataset.k = key;
  input.addEventListener('change', () => onChange(input.checked));
  const text = el('span', undefined, t(labelKey));
  if (locked) text.append(' ', el('em', 'bsat-lock', `🔒 ${t('lesson.design.lockedTag')}`));
  if (noteKey) text.append(el('small', 'bsat-toggle-note', t(noteKey)));
  label.append(input, text);
  return label;
}

export const sso = (ws: SatelliteWorkspace, prefix: string): HTMLElement =>
  toggle(`${prefix}sso`, 'build.sat.sso', ws.design.orbit.sso, (on) => ws.change(withSso(ws.design, on)), 'build.sat.ssoNote', ws.locked('orbit.sso'));
export const engine = (ws: SatelliteWorkspace, prefix: string): HTMLElement =>
  toggle(`${prefix}engine`, 'build.sat.engine', !!ws.design.propulsion, (on) => ws.change(withEngine(ws.design, on)), undefined, ws.locked('propulsion'));
export const camera = (ws: SatelliteWorkspace, prefix: string): HTMLElement =>
  toggle(`${prefix}camera`, 'build.sat.camera', !!ws.design.payload, (on) => ws.change(withCamera(ws.design, on)),
    // Explore has no menu for it, and it halves some satellites' load in the shadow
    ws.design.payload && ws.design.power.payloadInEclipse === false ? 'build.sat.cameraRests' : undefined, ws.locked('payload'));

const MOUNT_KEY: Readonly<Record<ArrayMount, string>> = {
  tracking: 'build.sat.mount.tracking', oneAxis: 'build.sat.mount.oneAxis', sunSide: 'build.sat.mount.sunSide',
  body: 'build.sat.mount.body', zenith: 'build.sat.mount.zenith', spinner: 'build.sat.mount.spinner',
};
const SHADOW_KEY = { on: 'build.sat.payloadInEclipse.on', off: 'build.sat.payloadInEclipse.off' } as const;
const REGULATION_KEY = { DET: 'build.sat.regulation.DET', PPT: 'build.sat.regulation.PPT' } as const;
const MODE_KEY = { gravityGradient: 'build.sat.mode.gravityGradient', spin: 'build.sat.mode.spin', threeAxis: 'build.sat.mode.threeAxis' } as const;

/** The menus' names and the fields they set, for the list of where a tab's numbers come from. */
export const MENU_FIELD = {
  mount: { key: 'build.sat.mount', path: 'power.mount' }, regulation: { key: 'build.sat.regulation', path: 'power.regulation' },
  payloadInEclipse: { key: 'build.sat.payloadInEclipse', path: 'power.payloadInEclipse' },
  mode: { key: 'build.sat.mode', path: 'adcs.mode' }, station: { key: 'build.sat.station', path: 'comms.station' },
} as const;

/** One of the design's menus, labelled and marked like a number field. */
export function menu(ws: SatelliteWorkspace, which: keyof typeof MENU_FIELD, prefix: string): HTMLElement {
  const d = ws.design;
  const { key: labelKey, path } = MENU_FIELD[which];
  const [options, value] = which === 'mount' ? [Object.entries(MOUNT_KEY), d.power.mount] as const
    : which === 'payloadInEclipse' ? [Object.entries(SHADOW_KEY), d.power.payloadInEclipse === false ? 'off' : 'on'] as const
      : which === 'regulation' ? [Object.entries(REGULATION_KEY), d.power.regulation] as const
        : which === 'mode' ? [Object.entries(MODE_KEY), d.adcs.mode] as const
          : [STATIONS.map((s) => [s.id, STATION_KEY[s.id]] as const), d.comms.station] as const;
  const s = select(`${prefix}${which}`, options.map(([v, k]) => ({ value: v, label: t(k) })), value, (v) => ws.change(withChoice(ws.design, which, v)));
  s.disabled = ws.locked(path);
  const label = field(t(labelKey), s, 'bx-field bsat-field');
  label.querySelector('.bx-field-name')!.append(' ', originTag(d, path));
  lockTag(ws, path, label);
  return label;
}

/**
 * The controls already drawn, brought up to the design without a rebuild:
 * each mark, and a box whose number the model moved (a sun-synchronous
 * orbit's inclination follows its height, the rule's yearly loss the life).
 * A box being typed in is left as it is.
 */
export function refreshControls(root: HTMLElement, design: SatelliteDesign, locked: (path: string) => boolean = () => false): void {
  for (const tag of root.querySelectorAll<HTMLElement>('[data-origin]')) tag.replaceWith(originTag(design, tag.dataset.origin!));
  const inc = root.querySelectorAll<HTMLInputElement>('input[data-path="orbit.inclination"]');
  for (const box of inc) {
    box.disabled = inclinationFollows(design) || locked('orbit.inclination');
    if (document.activeElement !== box && Number.isFinite(design.orbit.inclination)) box.value = typedText(design.orbit.inclination, getLang());
  }
  if (!lossIsRules(design)) return;
  for (const box of root.querySelectorAll<HTMLInputElement>('input[data-path="power.degPerYear"]')) {
    const loss = design.power.degPerYear;
    if (document.activeElement !== box) box.value = Number.isFinite(loss) ? typedText(shownValue(design, 'power.degPerYear', loss * SHOWN.percent), getLang()) : '';
  }
}

/**
 * The design date (the integration of D06; `DesignDate`): a date box and a
 * "Today" button, shared by the Explore level's head and the bench's. A day
 * the model does not take (empty, outside 1957–2200) puts the box back.
 */
export function designDateField(ws: SatelliteWorkspace, prefix: string): HTMLElement {
  const box = el('input', 'bx-text bsat-date');
  box.type = 'date';
  box.min = '1957-10-04';
  box.max = '2200-12-31';
  box.value = ws.date;
  box.dataset.k = `${prefix}date`;
  box.addEventListener('change', () => { if (!ws.setDate(box.value)) box.value = ws.date; });
  const today = button('watch-btn link bsat-today', t('build.sat.date.today'), () => { ws.setDate(todayDesignDate()); box.value = ws.date; });
  today.dataset.k = `${prefix}today`;
  const wrap = el('div', 'bsat-date-field');
  wrap.append(field(t('build.sat.date'), box, 'bx-field'));
  // T01: a design lesson fixes the day its figures are read on, so a grade comes out the same any day
  if (ws.lessonDesk) {
    box.disabled = true;
    wrap.append(el('em', 'bsat-lock', `🔒 ${t('lesson.design.lockedTag')}`));
  } else wrap.append(today);
  wrap.title = t('build.sat.date.note');
  return wrap;
}

/** A sun-synchronous orbit's inclination is J2's for its height, not the student's to type (where one exists). */
const inclinationFollows = (d: SatelliteDesign): boolean => d.orbit.sso && ssoInclinationDeg(d.orbit.perigee, d.orbit.apogee) !== null;
