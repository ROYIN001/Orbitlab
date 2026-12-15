/**
 * "My experiment" on EduSat-3U (`ExperimentUi`): a copy of the reference
 * design whose battery and mission payload can be changed, with everything
 * that follows shown from the one choice — the picture (the adapter draws
 * the chosen parts), the list of equipment, the mass, the energy through
 * three orbits — and the reference always there to compare with and go back
 * to. What is worked out (src/structure/edusat-design.ts,
 * src/structure/power-balance.ts) is kept apart from what only explains (the
 * energy-flow picture, marked as an illustration).
 */
import {
  BATTERIES, BATTERY_OPTIONS, CDS, CELLS_PER_PANEL, EDU_UNITS, PAYLOADS, PAYLOAD_OPTIONS, SOLAR_CELL,
  type BatteryOption, type PayloadOption,
} from '../../../structure/edusat';
import { REFERENCE_DESIGN, bayFit, changesFrom, designKey, eduFigures, satelliteRecord, type EduDesign, type EduFigures } from '../../../structure/edusat-design';
import type { HandoffTarget, SatelliteRecord } from '../../../structure/handoff';
import { chargeChart, energyFlow } from '../charts';
import { button, el, facts } from '../dom';
import type { StructureEnv } from '../env';
import type { StructureStore } from '../store';
import { num, tx } from '../text';
import { appendReceipt, designPanel, equipmentPanel, group, optionCard, recordSend } from './experiment';
import type { ExperimentUi, InfoCheck, InfoSource } from './types';

interface Context {
  /** the design against the specification's bounds, as rows */
  checks(): InfoCheck[];
  sources(ids: readonly string[]): InfoSource[];
}

const signed = (v: number, digits: number): string => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${num(Math.abs(v), digits)}`;

export function edusatExperiment(env: StructureEnv, ctx: Context): ExperimentUi {
  const cache = new Map<string, EduFigures>();
  const figuresOf = (d: EduDesign): EduFigures => {
    const key = designKey(d);
    let f = cache.get(key);
    if (!f) { f = eduFigures(d, env.power); cache.set(key, f); }
    return f;
  };
  const designOf = (store: StructureStore): EduDesign => store.showingMine ? store.progress.experiment! : REFERENCE_DESIGN;
  const mine = (store: StructureStore): boolean => store.showingMine;
  const recordOf = (store: StructureStore): SatelliteRecord => {
    const d = designOf(store);
    return satelliteRecord(figuresOf(d), `structure-edusat-${designKey(d).replaceAll(':', '-')}`, tx(mine(store) ? 'go.satName' : 'go.satNameRef'));
  };
  /** which half of the orbit the energy-flow illustration shows (the visit's) */
  let flowAt: 'sunlit' | 'eclipse' = 'sunlit';

  // ─── the options ──────────────────────────────────────────────────────────

  function optionsPanel(store: StructureStore): HTMLElement {
    const panel = designPanel(store, tx('exp.intro'), () => store.makeExperiment(REFERENCE_DESIGN));
    const showingMine = mine(store);
    const design = designOf(store);
    const set = (next: EduDesign): void => store.setExperiment(next);
    panel.append(group(tx('exp.power'), tx('edu.why.battery'), BATTERY_OPTIONS.map((b: BatteryOption) => optionCard(
      store, 'battery', b, design.battery, REFERENCE_DESIGN.battery, {
        labelText: tx(`edu.option.${b}`), description: tx(`edu.for.${b}`), fit: bayFit(BATTERIES[b]),
        line: `${num(BATTERIES[b].batteryWh!, 2)} ${tx('unit.Wh')} · ${num(BATTERIES[b].massKg, 2)} ${tx('unit.kg')}`,
      }, (battery) => set({ ...design, battery }),
    ))));
    panel.append(group(tx('exp.payload'), tx('edu.why.payload'), PAYLOAD_OPTIONS.map((p: PayloadOption) => {
      const l = PAYLOADS[p].loads[0];
      return optionCard(store, 'payload', p, design.payload, REFERENCE_DESIGN.payload, {
        labelText: tx(`edu.option.${p}`), description: tx(`edu.for.${p}`), fit: bayFit(PAYLOADS[p]),
        line: `${num(l.watts, 1)} ${tx('unit.W')} × ${l.minutes} ${tx('unit.min')} (${tx(`edu.window.${l.window}`)}) · ${num(PAYLOADS[p].massKg, 2)} ${tx('unit.kg')}`,
      }, (payload) => set({ ...design, payload }));
    })));
    const f = figuresOf(design);
    panel.append(el('p', 'st-small st-fixed', tx('exp.panels', {
      cells: 4 * CELLS_PER_PANEL, area: num(f.cellArea, 4), eff: num(SOLAR_CELL.efficiency * 100, 1), watts: num(f.power.arrayPower, 2),
    })));
    if (showingMine && changesFrom(design).length) panel.append(button(tx('exp.restore'), 'restore', () => set({ ...REFERENCE_DESIGN })));
    return panel;
  }

  // ─── the equipment list, and the designs side by side ─────────────────────

  function bomPanel(store: StructureStore): HTMLElement {
    const design = designOf(store), f = figuresOf(design);
    return equipmentPanel(store, EDU_UNITS.map((unit) => {
      const part = f.parts.find((p) => p.unit === unit)!;
      const option = unit === 'battery' ? design.battery : unit === 'payload' ? design.payload : null;
      const watts = part.loads.map((l) => `${num(l.watts, 2)}${l.minutes ? ` × ${l.minutes} ${tx('unit.min')}` : ''}`).join(' + ');
      return { unit, name: tx(`edu.unit.${unit}`), option: option ? tx(`edu.option.${option}`) : '', massKg: part.massKg, watts };
    }), f.massKg);
  }

  function comparePanel(store: StructureStore): HTMLElement {
    const panel = el('section', 'st-panel st-compare');
    const design = designOf(store), now = figuresOf(design), ref = figuresOf(REFERENCE_DESIGN);
    panel.append(el('h2', '', tx('exp.compare')));
    const changes = mine(store) ? changesFrom(design) : [];
    panel.append(el('p', 'st-small', changes.length ? tx('exp.changed', { n: changes.length }) : tx('exp.same')));
    const table = el('table', 'st-table st-diff');
    const head = el('tr');
    head.append(el('th', '', ''), el('th', '', tx('exp.reference')), el('th', '', tx(mine(store) ? 'exp.mine' : 'exp.reference')), el('th', '', tx('exp.difference')));
    table.append(head);
    /** `worse`: which way of the difference is the worse one (+1: more is worse, −1: less is worse, 0: neither) */
    const row = (label: string, a: string, b: string, delta = '', worse = 0): void => {
      const tr = el('tr', a !== b ? 'is-changed' : '');
      const th = el('th', '', label);
      th.scope = 'row';
      tr.append(th, el('td', '', a), el('td', '', b), el('td', worse > 0 ? 'st-worse' : worse < 0 ? 'st-better' : '', delta));
      table.append(tr);
    };
    const dMass = now.massKg - ref.massKg, dCap = now.batteryWh - ref.batteryWh, dMin = now.power.minChargeWh - ref.power.minChargeWh;
    row(tx('edu.unit.battery'), tx(`edu.option.${REFERENCE_DESIGN.battery}`), tx(`edu.option.${design.battery}`));
    row(tx('edu.unit.payload'), tx(`edu.option.${REFERENCE_DESIGN.payload}`), tx(`edu.option.${design.payload}`));
    row(tx('res.mass'), `${num(ref.massKg, 3)} ${tx('unit.kg')}`, `${num(now.massKg, 3)} ${tx('unit.kg')}`, dMass ? signed(dMass, 3) : '', Math.sign(dMass));
    row(tx('res.capacity'), `${num(ref.batteryWh, 2)} ${tx('unit.Wh')}`, `${num(now.batteryWh, 2)} ${tx('unit.Wh')}`, dCap ? signed(dCap, 2) : '', -Math.sign(dCap));
    row(tx('res.minCharge'), `${num(ref.power.minChargeWh, 2)} ${tx('unit.Wh')}`, `${num(now.power.minChargeWh, 2)} ${tx('unit.Wh')}`, dMin ? signed(dMin, 2) : '');
    row(tx('res.shortfall'), ref.powered ? tx('res.none') : tx('res.shortShort'), now.powered ? tx('res.none') : tx('res.shortShort'), '', now.powered === ref.powered ? 0 : now.powered ? -1 : 1);
    panel.append(table);
    if (store.level !== 'watch') {
      // every choice at once: what each combination of the two systems comes to
      panel.append(el('h3', '', tx('exp.all')));
      const grid = el('table', 'st-table st-grid');
      const top = el('tr');
      top.append(el('th', '', ''), ...PAYLOAD_OPTIONS.map((p) => el('th', '', tx(`edu.option.${p}`))));
      grid.append(top);
      for (const b of BATTERY_OPTIONS) {
        const tr = el('tr');
        const th = el('th', '', tx(`edu.option.${b}`));
        th.scope = 'row';
        tr.append(th);
        for (const p of PAYLOAD_OPTIONS) {
          const f = figuresOf({ battery: b, payload: p });
          const td = el('td', `${f.powered ? 'st-cell-ok' : 'st-cell-short'}${b === design.battery && p === design.payload ? ' is-now' : ''}`);
          td.append(el('strong', '', f.powered ? tx('res.okShort') : tx('res.shortShort')),
            el('span', 'st-small', `${num(f.massKg, 2)} ${tx('unit.kg')} · ${tx('exp.lowest', { pct: num((100 * f.power.minChargeWh) / f.power.capacityWh, 0) })}`));
          if (b === REFERENCE_DESIGN.battery && p === REFERENCE_DESIGN.payload) td.append(el('span', 'st-tag', tx('exp.reference')));
          tr.append(td);
        }
        grid.append(tr);
      }
      panel.append(grid, el('p', 'st-small', tx('exp.all.note')));
    }
    return panel;
  }

  // ─── the details: the ledger, the scenario, the method, the bounds ────────

  function detailsPanel(store: StructureStore): HTMLElement {
    const panel = el('section', 'st-panel st-details');
    const f = figuresOf(designOf(store)), r = f.power;
    panel.append(el('h2', '', tx('res.details')));
    const fold = (title: string, k: string, open: boolean, ...body: (HTMLElement | SVGElement)[]): HTMLDetailsElement => {
      const d = el('details', 'st-fold');
      // as the learner left it: the panel is redrawn on every press, and a reading opened must not snap shut
      d.open = store.foldOpen(k, open);
      d.addEventListener('toggle', () => store.setFold(k, d.open));
      const s = el('summary', '', title);
      s.dataset.k = `fold:${k}`;
      d.append(s, ...body);
      return d;
    };
    const row = (label: string, value: string, key: string) => ({ label, value, mark: ['fig', key] as [string, string] });
    panel.append(fold(tx('res.ledger'), 'ledger', true, facts([
      row(tx('res.array'), `${num(r.arrayPower, 2)} ${tx('unit.W')}`, 'array'),
      row(tx('res.bus'), `${num(r.busPower, 2)} ${tx('unit.W')}`, 'bus'),
      row(tx('res.loadDay'), `${num(r.dayLoad, 2)} ${tx('unit.W')}`, 'loadDay'),
      row(tx('res.loadNight'), `${num(r.eclipseLoad, 2)} ${tx('unit.W')}`, 'loadNight'),
      row(tx('res.energyIn'), `${num(r.perOrbit.supplyWh, 2)} ${tx('unit.Wh')}`, 'energyIn'),
      row(tx('res.energyOut'), `${num(r.perOrbit.demandWh, 2)} ${tx('unit.Wh')}`, 'energyOut'),
      row(tx('res.floor'), `${num(r.floorWh, 2)} ${tx('unit.Wh')}`, 'floor'),
    ], 'st-facts st-figures'), el('p', 'st-small', tx('res.scenario', { eclipse: num(r.eclipse / 60, 1), period: num(r.period / 60, 1) })), el('p', 'st-small', tx('res.attitude'))));
    // the picture that explains, kept apart from what is worked out
    const flow = el('div', 'st-flow');
    const seg = el('div', 'st-seg');
    seg.append(
      button(tx('flow.sunlit'), 'flow:sunlit', () => { flowAt = 'sunlit'; store.emit('panels'); }, { pressed: flowAt === 'sunlit' }),
      button(tx('flow.eclipse'), 'flow:eclipse', () => { flowAt = 'eclipse'; store.emit('panels'); }, { pressed: flowAt === 'eclipse' }),
    );
    flow.append(seg, energyFlow(flowAt), el('p', 'st-small st-illustration', tx('flow.note')));
    panel.append(fold(tx('flow.title'), 'flow', false, flow));
    if (store.level === 'engineer') {
      panel.append(fold(tx('res.method'), 'method', false,
        el('p', 'st-small', tx('res.method.text', { charge: num(r.chargeEff, 3) })),
        el('h4', '', tx('res.steady')),
        el('p', 'st-small', tx('res.steady.array', { need: num(f.steady.arrayNeeded, 2), given: num(f.steady.arrayGiven, 2) })),
        el('p', 'st-small', tx('res.steady.battery', { need: num(f.steady.batteryNeeded, 2), given: num(f.steady.batteryFitted, 2) }))));
      const checks = el('table', 'st-table');
      const head = el('tr');
      for (const k of ['spec.col.what', 'spec.col.value', 'spec.col.limit', 'spec.col.ref']) head.append(el('th', '', tx(k)));
      checks.append(head);
      for (const c of ctx.checks()) {
        const tr = el('tr', c.ok ? '' : 'st-worse');
        tr.append(el('th', '', c.label), el('td', 'st-num', c.value), el('td', 'st-num', c.limit), el('td', 'st-small', c.ref));
        checks.append(tr);
      }
      panel.append(fold(tx('spec.title'), 'spec', false, checks, el('p', 'st-small', tx('spec.note'))));
      const src = el('ul', 'st-sources');
      for (const s of ctx.sources(['cds14', 'cds13', 'azur-3g30', 'nasa-sst-power', 'smad', 'tudelft', 'iau', 'cell-18650', 'eclipse-model', 'pilot'])) {
        const li = el('li');
        if (s.url) { const a = el('a', '', s.title); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); } else li.append(s.title);
        li.append(el('span', 'st-small', ` — ${s.note ?? ''} (${s.scope ?? ''})`));
        src.append(li);
      }
      panel.append(fold(tx('res.sources'), 'sources', false, src));
    }
    panel.append(el('p', 'st-small', tx('res.limits')));
    return panel;
  }

  // ─── handing it on ────────────────────────────────────────────────────────

  function send(store: StructureStore, where: HandoffTarget): void {
    const key = designKey(designOf(store));
    const r = env.handoff.send(where, recordOf(store), store.level);
    recordSend(store, key, where, r);
  }

  function restoreLaunch(store: StructureStore): void {
    if (!env.handoff.canRestoreLaunch()) { store.emit('panels'); return; }
    if (env.handoff.restoreLaunch(store.level)) {
      if (store.sent?.where === 'launch') store.sent = null;
      store.noteSend('ok', () => tx('go.restored'));
    } else {
      store.noteSend('no', () => tx('go.restoreFailed', { reason: tx('go.refused.restore') }));
      store.emit('panels');
    }
  }

  function handoffPanel(store: StructureStore): HTMLElement {
    const panel = el('section', 'st-panel st-go');
    const f = figuresOf(designOf(store));
    // what the app would send, by its own satellite model: read from the app, not from this section's figures
    const sat = env.handoff.preview(recordOf(store));
    panel.append(el('h2', '', tx('go.title')), el('p', 'st-small st-hypo', tx('go.hypothetical')));
    panel.append(el('h3', '', tx('go.preview')), facts([
      { label: tx('go.name'), value: sat.name, mark: ['send', 'name'] },
      { label: tx('go.massSent'), value: `${num(sat.massKg, 3)} ${tx('unit.kg')}`, mark: ['send', 'mass'] },
      { label: tx('go.size'), value: `${num(sat.size.width * 1000, 0)} × ${num(sat.size.height * 1000, 0)} × ${num(sat.size.depth * 1000, 1)} ${tx('unit.mm')}`, mark: ['send', 'size'] },
      { label: tx('go.drag'), value: `${num(sat.dragArea, 4)} ${tx('unit.m2')} / ${num(sat.cd, 1)} / ${num(sat.cr, 1)}`, mark: ['send', 'drag'] },
      { label: tx('go.orbitSent'), value: tx('go.orbitValue', { inc: num(sat.inclination, 2) }), mark: ['send', 'orbit'] },
    ]), el('p', 'st-small', tx('go.notSent')));
    if (Math.abs(sat.massKg - f.massKg) > 5e-4) panel.append(el('p', 'st-msg st-msg-no', tx('go.previewOff', { mass: num(sat.massKg, 3) })));
    const actions = el('div', 'st-actions');
    actions.append(
      button(tx('go.orbit'), 'go:orbit', () => send(store, 'orbit'), { cls: 'st-primary' }),
      button(tx('go.launch'), 'go:launch', () => send(store, 'launch')),
    );
    panel.append(actions);
    if (store.sendNote) panel.append(el('p', `st-msg st-msg-${store.sendNote.kind}`, store.sendNote.text()));
    // Launch's earlier mission, which a send replaced: one press puts it back, while Launch still holds what was sent
    if (env.handoff.canRestoreLaunch()) panel.append(button(tx('go.undoLaunch'), 'go:undoLaunch', () => restoreLaunch(store)));
    appendReceipt(panel, store, designKey(designOf(store)));
    const more = el('details', 'st-fold');
    more.open = store.foldOpen('go', false);
    more.addEventListener('toggle', () => store.setFold('go', more.open));
    const sum = el('summary', '', tx('go.about'));
    sum.dataset.k = 'fold:go';
    more.append(sum, el('p', 'st-small', tx('go.orbitDoes')), el('p', 'st-small', tx('go.launchDoes')), el('p', 'st-small', tx('go.separate')), el('p', 'st-small', tx('go.replaces')));
    panel.append(more);
    return panel;
  }

  // ─── under the picture ────────────────────────────────────────────────────

  function strip(store: StructureStore): HTMLElement {
    const box = el('div', 'st-strip');
    const design = designOf(store), f = figuresOf(design), ref = figuresOf(REFERENCE_DESIGN), r = f.power;
    box.dataset.design = f.key;
    const usable = r.capacityWh - r.floorWh, need = r.perOrbit.eclipseDemandWh / r.dischargeEff;
    const verdict = el('div', `st-verdict ${f.powered ? 'st-ok' : 'st-short'}`);
    verdict.append(el('strong', '', f.powered ? tx('res.ok') : tx('res.short')),
      el('span', 'st-small', tx(f.powered ? 'res.why.ok' : 'res.why.short', { need: num(need, 2), usable: num(usable, 2) })));
    const tiles = el('div', 'st-tiles');
    const tile = (label: string, value: string, key: string, delta: string, tone: '' | 'worse' | 'better' = ''): void => {
      const t = el('div', 'st-tile');
      const v = el('strong', '', value);
      v.dataset.fig = key;
      t.append(el('span', 'st-tile-label', label), v);
      if (delta) t.append(el('span', `st-tile-delta${tone ? ` st-${tone}` : ''}`, delta));
      tiles.append(t);
    };
    const showDelta = mine(store);
    const dMass = f.massKg - ref.massKg, dCap = f.batteryWh - ref.batteryWh;
    tile(tx('res.mass'), `${num(f.massKg, 3)} ${tx('unit.kg')}`, 'mass',
      showDelta && dMass ? tx('res.delta', { d: signed(dMass, 3) }) : tx('res.ofLimit', { limit: num(CDS.massKg, 2) }), showDelta && dMass > 0 ? 'worse' : '');
    tile(tx('res.capacity'), `${num(f.batteryWh, 2)} ${tx('unit.Wh')}`, 'capacity', showDelta && dCap ? tx('res.delta', { d: signed(dCap, 2) }) : '', showDelta && dCap > 0 ? 'better' : '');
    tile(tx('res.minCharge'), `${num(r.minChargeWh, 2)} ${tx('unit.Wh')} (${tx('unit.percent', { n: num((100 * r.minChargeWh) / r.capacityWh, 0) })})`, 'minCharge', tx('res.floorAt', { wh: num(r.floorWh, 2) }));
    const short = r.shortfalls[0];
    tile(tx('res.shortfall'), short ? tx('res.shortEach', { minutes: num((short.end - short.start) / 60, 1), wh: num(short.unmetWh, 2) }) : tx('res.none'), 'shortfall', '', short ? 'worse' : '');
    const chart = el('div', 'st-strip-chart');
    chart.append(chargeChart(r, f.scenario.orbits, true));
    const computed = el('p', 'st-small st-computed', tx('res.computed'));
    box.append(verdict, tiles, chart, computed);
    return box;
  }

  return {
    panels(store) {
      const out = [optionsPanel(store)];
      if (store.progress.experiment || store.level !== 'watch') out.push(bomPanel(store), comparePanel(store), detailsPanel(store));
      else out.push(bomPanel(store));
      out.push(handoffPanel(store));
      return out;
    },
    strip,
    badge(store) {
      if (!mine(store)) return { text: tx('exp.reference'), mine: false };
      const design = designOf(store), changes = changesFrom(design);
      const d = figuresOf(design).massKg - figuresOf(REFERENCE_DESIGN).massKg;
      return { text: changes.length ? tx('exp.badge', { n: changes.length, d: signed(d, 3) }) : tx('exp.badge.same'), mine: true };
    },
    changedUnits: (store) => (mine(store) ? changesFrom(designOf(store)).map((c) => c.unit) : []),
    labels(store) {
      const d = designOf(store);
      const changed = new Set<string>(mine(store) ? changesFrom(d).map((c) => c.unit) : []);
      return [
        { unit: 'battery', text: tx(`edu.option.${d.battery}`), changed: changed.has('battery') },
        { unit: 'payload', text: tx(`edu.option.${d.payload}`), changed: changed.has('payload') },
      ];
    },
    verdict(store) {
      const f = figuresOf(designOf(store));
      return { key: f.key, text: f.powered ? tx('res.ok') : tx('res.short') };
    },
  };
}
