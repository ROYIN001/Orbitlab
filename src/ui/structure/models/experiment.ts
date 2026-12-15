/** Controls, inventory and destination receipts shared by the two satellite experiments. */
import { RECEIPT_TOLERANCE, checkReceipt, type HandoffTarget, type SendResult } from '../../../structure/handoff';
import { button, el } from '../dom';
import type { StructureStore } from '../store';
import { num, tx } from '../text';

const mm = (m: number): string => num(m * 1000, 0);

export function designPanel(store: StructureStore, intro: string, create: () => void): HTMLElement {
  const panel = el('section', 'st-panel st-exp');
  const showingMine = store.showingMine;
  panel.append(el('h2', '', tx('exp.title')));
  if (!store.hasExperiment) {
    panel.append(el('p', '', intro), button(tx('exp.create'), 'create', create, { cls: 'st-primary' }));
  } else {
    const which = el('div', 'st-seg');
    which.setAttribute('role', 'group');
    which.setAttribute('aria-label', tx('exp.showing'));
    which.append(
      button(tx('exp.reference'), 'show:reference', () => store.showDesign('reference'), { pressed: !showingMine }),
      button(tx('exp.mine'), 'show:mine', () => store.showDesign('mine'), { pressed: showingMine }),
    );
    panel.append(which);
    if (!showingMine) panel.append(el('p', 'st-small', tx('exp.referenceFixed')));
  }
  return panel;
}

export const group = (title: string, why: string, cards: HTMLElement[]): HTMLElement => {
  const fs = el('fieldset', 'st-options');
  fs.append(el('legend', '', title), ...cards, el('p', 'st-small', why));
  return fs;
};

export function optionCard<T extends string>(
  store: StructureStore, group: 'battery' | 'payload', option: T, current: T, reference: T,
  { labelText, description, line, fit }: {
    labelText: string; description: string; line: string; fit?: { height: number; limit: number } | null;
  }, set: (v: T) => void,
): HTMLElement {
  const label = el('label', `st-option${option === current ? ' is-on' : ''}`);
  const input = el('input');
  input.type = 'radio';
  input.name = `st-${group}`;
  input.value = option;
  input.checked = option === current;
  input.disabled = !store.showingMine;
  input.dataset.k = `${group}:${option}`;
  input.addEventListener('change', () => set(option));
  const text = el('span', 'st-option-text');
  const head = el('strong', '', labelText);
  if (option === reference) head.append(' ', el('span', 'st-tag', tx('exp.reference')));
  text.append(head, el('span', 'st-option-why', description), el('span', 'st-small', line));
  if (fit) text.append(el('span', 'st-small', tx('exp.fit', { h: mm(fit.height), limit: mm(fit.limit) })));
  label.append(input, text);
  return label;
}

export function equipmentPanel(store: StructureStore, rows: {
  unit: string; name: string; option: string; massKg: number; watts: string;
}[], massKg: number, totalW = ''): HTMLElement {
  const panel = el('section', 'st-panel st-bom');
  const changed = new Set(store.adapter.experiment?.changedUnits(store));
  panel.append(el('h2', '', tx('bom.title')));
  const table = el('table', 'st-table');
  const head = el('tr');
  for (const k of ['bom.part', 'bom.mass', 'bom.power']) head.append(el('th', '', tx(k)));
  table.append(head);
  const selected = store.shown()?.id ?? null;
  for (const { unit, name, option, massKg, watts } of rows) {
    const tr = el('tr', `${changed.has(unit) ? 'is-changed' : ''}${selected === unit ? ' is-selected' : ''}`);
    const th = el('th');
    th.scope = 'row';
    th.append(button(name, `bom:${unit}`, () => store.select(unit, true), { cls: 'st-link' }));
    // what is fitted, under the unit's name (a unit with options), marked when it is not the reference's
    if (option) {
      const fitted = el('span', 'st-small st-fitted', `${tx('bom.fitted')}: ${option}`);
      if (changed.has(unit)) fitted.append(' ', el('span', 'st-tag st-tag-changed', tx('bom.changed')));
      th.append(fitted);
    }
    tr.append(th, el('td', 'st-num', num(massKg, 2)), el('td', 'st-num', watts || '—'));
    table.append(tr);
  }
  const total = el('tr', 'st-total');
  const totalTh = el('th', '', tx('bom.total'));
  totalTh.scope = 'row';
  const sum = el('td', 'st-num', num(massKg, 2));
  sum.dataset.fig = 'bomMass';
  total.append(totalTh, sum, el('td', 'st-num', totalW));
  table.append(total);
  panel.append(table, el('p', 'st-small', tx('bom.note', { kg: tx('unit.kg'), w: tx('unit.W') })));
  return panel;
}

export function recordSend(store: StructureStore, key: string, where: HandoffTarget, r: SendResult): void {
  // a refusal leaves the record of what was last handed on as it was, and stays here to say why
  if (!r.ok) {
    const reason = r.reason === 'checks' ? () => tx('go.refused.checks', { n: r.issues }) : () => tx(`go.refused.${r.reason}`);
    store.noteSend('no', () => tx('go.refused', { reason: reason() }));
    store.emit('panels');
    return;
  }
  store.sendNote = null;
  store.sent = { where, key, sent: r.sent, receipt: r.receipt, check: r.receipt && checkReceipt(r.sent, r.receipt) };
}

export function appendReceipt(panel: HTMLElement, store: StructureStore, key: string): void {
  const last = store.sent;
  const held = last?.where === 'orbit' ? store.env.handoff.heldOrbit(store.model) : undefined;
  if (last && held !== undefined && (last.key !== key || !held)) {
    panel.append(el('p', 'st-msg st-msg-no', tx(last.key !== key ? 'go.changed' : 'go.withdrawn')));
    return;
  }
  const s = last && held ? { ...last, receipt: held, check: checkReceipt(last.sent, held) } : last;
  if (s) {
    const p = el('p', 'st-small st-sent', tx('go.sent', { name: s.sent.name, mass: num(s.sent.massKg, 3), where: tx(`go.where.${s.where}`) }));
    p.dataset.sent = s.key;
    panel.append(p);
    if (!s.receipt) panel.append(el('p', 'st-small', tx('go.noReadBack', { where: tx(`go.where.${s.where}`) })));
    if (s.receipt && s.check) {
      // what the destination holds, read back from it
      const r = s.receipt, km = (m: number): string => num(m / 1000, 1);
      const inc = r.inclination === 'sso' ? tx('go.held.sso') : r.inclination === 'site' ? '?' : `${num(r.inclination, 2)}°`;
      const held = el('p', 'st-small', tx('go.held', { mass: num(r.mass, 3), pe: km(r.perigeeAlt), ap: km(r.apogeeAlt), inc }));
      held.dataset.held = s.where;
      panel.append(held);
      const off = [!s.check.mass && tx('go.off.mass'), !s.check.orbit && tx('go.off.orbit'), !s.check.whole && tx('go.off.replaced', { n: r.replaced })].filter(Boolean).join(', ');
      const T = RECEIPT_TOLERANCE;
      // Launch holds a sun-synchronous target, not an inclination in degrees: its check is that both are sun-synchronous
      const tol = { g: num(T.kg * 1000, 1), km: num(T.m / 1000, 0), deg: num(T.deg, 2) };
      const verdict = el('p', `st-msg ${s.check.ok ? 'st-msg-ok' : 'st-msg-no'}`, s.check.ok
        ? tx(typeof r.inclination === 'number' ? 'go.received' : 'go.received.sso', tol)
        : tx('go.receivedOff', { what: off }));
      verdict.dataset.check = s.check.ok ? 'ok' : 'off';
      panel.append(verdict);
      // Orbit's planner may keep a spacecraft the learner chose there: its analyses then use that one's mass
      if (r.analysisMass !== undefined && Math.abs(r.analysisMass - r.mass) >= T.kg) panel.append(el('p', 'st-small', tx('go.otherCraft', { mass: num(r.analysisMass, 0) })));
    }
    if (s.key !== key) panel.append(el('p', 'st-msg st-msg-no', tx('go.changed')));
  }
}
