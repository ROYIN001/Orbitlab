import {
  CUBE_BATTERIES, CUBE_CYCLE, CUBE_PAYLOADS, CUBE_REFERENCE, cubeFigures, cubePreview, type CubeSatDesign,
} from '../../../structure/cubesat';
import { chargeAt } from '../../../structure/power-balance';
import { chargeChart } from '../charts';
import { button, el, facts } from '../dom';
import type { StructureStore } from '../store';
import { num, tx } from '../text';
import { appendReceipt, designPanel, equipmentPanel, group, optionCard, recordSend } from './experiment';
import type { ExperimentUi } from './types';

const designOf = (store: StructureStore) => store.showingMine ? store.progress.cube.experiment! : CUBE_REFERENCE;
const keyOf = (d: CubeSatDesign) => `cubesat:${d.battery}:${d.payload}`;
const fields = ['battery', 'payload'] as const;
const changed = (d: CubeSatDesign) => fields.filter((id) => d[id] !== CUBE_REFERENCE[id]);
export const cubeOption = (id: CubeSatDesign[keyof CubeSatDesign]) => id === 'small' || id === 'large'
  ? tx('cube.option.battery', { wh: CUBE_BATTERIES[id].capacityWh }) : tx(`cube.option.${id}`);
const qty = (n: number, unit: string, digits = 2) => `${num(n, digits)} ${tx(`unit.${unit}`)}`;
const reference = cubeFigures(CUBE_REFERENCE);
type Figures = typeof reference;

function choices(store: StructureStore, d: CubeSatDesign): HTMLElement {
  const panel = designPanel(store, tx('cube.intro'), () => store.makeExperiment(CUBE_REFERENCE));
  panel.append(
    group(tx('exp.power'), tx('cube.whyBattery'), (['small', 'large'] as const).map((id) => {
      const b = CUBE_BATTERIES[id];
      return optionCard(store, 'battery', id, d.battery, CUBE_REFERENCE.battery, {
        labelText: cubeOption(id), description: tx(`cube.use.${id}`),
        line: `${qty(b.massKg, 'kg')} · ${qty(b.height * 1000, 'mm', 0)}`,
      }, (battery) => store.setExperiment({ ...d, battery }));
    })),
    group(tx('exp.payload'), tx('cube.whyPayload'), (['radio', 'camera'] as const).map((id) => {
      const p = CUBE_PAYLOADS[id];
      return optionCard(store, 'payload', id, d.payload, CUBE_REFERENCE.payload, {
        labelText: cubeOption(id), description: tx(`cube.use.${id}`),
        line: `${qty(p.powerW, 'W', 0)} · ${qty(p.massKg, 'kg')} · ${qty(p.height * 1000, 'mm', 0)}`,
      }, (payload) => store.setExperiment({ ...d, payload }));
    })),
    el('p', 'st-small st-fixed', tx('cube.panels')),
  );
  if (changed(d).length) panel.append(button(tx('exp.restore'), 'restore', () => store.setExperiment(CUBE_REFERENCE)));
  return panel;
}

function comparison(f: Figures): HTMLElement {
  const panel = el('section', 'st-panel st-compare');
  const pair = (key: string, a: number, b: number, unit: string) => ({
    label: tx(key), value: `${num(a)} → ${qty(b, unit)}`, cls: a === b ? '' : 'is-changed',
  });
  panel.append(el('h2', '', tx('exp.compare')), el('p', 'st-small', tx('cube.compare')), facts([
    pair('res.mass', reference.massKg, f.massKg, 'kg'),
    pair('info.power', reference.demand, f.demand, 'W'),
    pair('res.capacity', reference.batteryWh, f.batteryWh, 'Wh'),
    pair('res.minCharge', reference.power.minChargeWh, f.power.minChargeWh, 'Wh'),
    pair('cube.unmet', reference.unmetWh, f.unmetWh, 'Wh'),
  ]));
  return panel;
}

function orbit(store: StructureStore, d: CubeSatDesign, f: Figures): HTMLElement {
  const panel = el('section', 'st-panel st-go');
  const sat = cubePreview(`CubeSat 3U · ${cubeOption(d.battery)} · ${cubeOption(d.payload)}`, f);
  const key = keyOf(d);
  panel.append(el('h2', '', tx('go.title')), el('p', 'st-small st-hypo', tx('go.hypothetical')), el('p', 'st-small', tx('cube.direct')),
    el('h3', '', tx('go.preview')), facts([
      { label: tx('go.name'), value: sat.name, mark: ['send', 'name'] },
      { label: tx('res.mass'), value: qty(sat.massKg, 'kg'), mark: ['send', 'mass'] },
      { label: tx('go.drag'), value: `${qty(sat.dragArea, 'm2', 3)} / ${num(sat.cd, 1)} / ${num(sat.cr, 1)}`, mark: ['send', 'drag'] },
      { label: tx('go.orbitSent'), value: tx('cube.orbit', { km: num(sat.perigee / 1000, 0), inc: num(sat.inclination, 1) }), mark: ['send', 'orbit'] },
    ]), el('p', 'st-small', tx('cube.scope')), el('p', 'st-small', tx('go.notSent')),
    button(tx('go.orbit'), 'go:orbit', () => recordSend(store, key, 'orbit', store.env.handoff.sendCube(sat, store.level)), { cls: 'st-primary' }));
  if (store.sendNote) panel.append(el('p', `st-msg st-msg-${store.sendNote.kind}`, store.sendNote.text()));
  appendReceipt(panel, store, key);
  return panel;
}

const verdict = (f: Figures) => tx(f.power.shortfalls.length ? 'res.shortShort' : 'res.okShort');
const draining = (f: Figures) => f.power.finalChargeWh < chargeAt(f.power, f.power.period) - 1e-8;

export function cubeExperiment(): ExperimentUi {
  // A readout shared by the four cases so they can be compared at the same instant.
  let minute = 95;
  function energy(store: StructureStore, f: Figures): HTMLElement {
    const panel = el('section', 'st-panel');
    const r = f.power;
    const input = el('input'), output = el('output'), label = el('label', 'st-slider');
    input.type = 'range';
    input.min = '0';
    input.max = String(r.period * CUBE_CYCLE.cycles / 60);
    input.step = '0.1';
    input.value = String(minute);
    input.dataset.k = 'minute';
    label.append(tx('res.chart.time'), input);
    const read = () => {
      minute = Number(input.value);
      const t = minute * 60, light = t < Number(input.max) * 60 && t % r.period < r.daylight;
      const text = `${qty(minute, 'min', 1)} · ${tx(light ? 'flow.sun' : 'flow.shadow')} · ${qty(chargeAt(r, t), 'Wh')}`;
      output.textContent = text;
      input.setAttribute('aria-valuetext', text);
    };
    input.addEventListener('input', read);
    read();
    panel.append(el('h2', '', tx('res.details')), el('p', '', tx('cube.cycle')), chargeChart(r, CUBE_CYCLE.cycles, false, input),
      label, el('p', 'st-small', tx('cube.legend')), output);
    if (r.shortfalls.length) panel.append(el('p', 'st-msg st-msg-no', `${tx('res.shortfall')} · ${r.shortfalls.map((s) =>
      `${num(s.start / 60, 1)}–${qty(s.end / 60, 'min', 1)}`).join(' · ')}`));
    else if (draining(f)) panel.append(el('p', 'st-msg st-msg-no', tx('cube.drain')));
    if (store.level === 'engineer') panel.append(el('h3', '', tx('res.method')), el('p', 'st-small', tx('cube.method')));
    panel.append(el('p', 'st-small', tx('cube.basis')));
    return panel;
  }

  return {
    panels(store) {
      const d = designOf(store), f = cubeFigures(d);
      const inventory = equipmentPanel(store, f.parts.map((p) => ({
        unit: p.id, name: store.adapter.name(p.id), massKg: p.massKg, watts: num(p.powerW, 1),
        option: p.id === 'battery' || p.id === 'payload' ? cubeOption(d[p.id]) : '',
      })), f.massKg, num(f.demand, 1));
      return [choices(store, d), energy(store, f), comparison(f), inventory, orbit(store, d, f)];
    },
    strip(store) {
      const d = designOf(store), f = cubeFigures(d), short = f.power.shortfalls.length > 0;
      const box = el('div', 'st-strip'), tiles = el('div', 'st-tiles'), chart = el('div', 'st-strip-chart');
      box.dataset.design = keyOf(d);
      const status = el('div', `st-verdict ${short ? 'st-short' : 'st-ok'}`);
      status.append(el('strong', '', verdict(f)), el('span', 'st-small', short
        ? `${tx('cube.unmet')} ${qty(f.unmetWh, 'Wh')}` : tx(draining(f) ? 'cube.drain' : 'cube.full')));
      const tile = (key: string, label: string, value: string) => {
        const node = el('div', 'st-tile'), strong = el('strong', '', value);
        strong.dataset.fig = key;
        node.append(el('span', 'st-tile-label', tx(label)), strong);
        tiles.append(node);
      };
      tile('mass', 'res.mass', qty(f.massKg, 'kg'));
      tile('demand', 'info.power', qty(f.demand, 'W', 1));
      tile('capacity', 'res.capacity', qty(f.batteryWh, 'Wh', 0));
      tile('minCharge', 'res.minCharge', qty(f.power.minChargeWh, 'Wh'));
      chart.append(chargeChart(f.power, CUBE_CYCLE.cycles, true));
      box.append(status, tiles, chart, el('p', 'st-small st-computed', tx('cube.summary')));
      return box;
    },
    badge(store) {
      if (!store.showingMine) return { text: tx('exp.reference'), mine: false };
      const d = designOf(store), n = changed(d).length;
      return { text: n ? tx('exp.badge', { n, d: `+${num(cubeFigures(d).massKg - reference.massKg)}` }) : tx('exp.badge.same'), mine: true };
    },
    changedUnits: (store) => changed(designOf(store)),
    labels(store) {
      const d = designOf(store);
      return fields.map((unit) => ({ unit, text: cubeOption(d[unit]), changed: d[unit] !== CUBE_REFERENCE[unit] }));
    },
    verdict(store) {
      const d = designOf(store);
      return { key: keyOf(d), text: verdict(cubeFigures(d)) };
    },
  };
}
