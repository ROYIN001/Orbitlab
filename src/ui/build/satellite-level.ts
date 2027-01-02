/**
 * The Build section's Explore level, satellite side (roadmap D06,
 * docs/ROADMAP-PART2-3.md; Phase 4 map §2.7, track B): design a satellite
 * from a template.
 *
 * Pick where to start — NAPA-2, a THEOS-2-class imager, or one of the
 * catalogue's classes (src/data/satellite-templates.ts) — then change its
 * orbit, its loads and array and battery, its engine and propellant, its
 * radio and its camera. Its figures are worked out as the student types
 * (src/design/satellite-model.ts `designFigures`, over the D06 cores): the
 * eclipse, the array and battery it needs, the Δv budget, the torques, the
 * link margin, the ground sample; at a glance at the side, in full below.
 * What does not work, what is thin, and what is an estimate are said in
 * words. Every number carries its mark: sourced (and where from), an
 * estimate, or the student's own. The design is saved, exported and
 * imported like a rocket (the store's 'satellite' kind), and "Send to
 * Orbit" puts it in its orbit in the Orbit section with no launch (the C1
 * hand-off, `BuildScreenHost.toOrbit`), where the lifetime analysis flies
 * its mass and drag area; "Fly it" (src/ui/build/satellite-fly.ts, the
 * integration of D06, map §2.6 c) flies it on a rocket in the Launch
 * section as the mission's own satellite. Its figures are read on the
 * workspace's design date, shown and set in the head.
 *
 * The thin DOM part: the design lives in the `SatelliteWorkspace` the
 * Engineer level's bench shares; this draws it and turns the student's
 * input into edits. Controls are rebuilt only when their shape changes (an
 * engine or a camera added, another template), so typing is never
 * interrupted, and the keyboard stays where it was.
 */
import { t } from '../../i18n';
import { RAD } from '../../physics/constants';
import { SATELLITE_TEMPLATES, satelliteTemplateById } from '../../data/satellite-templates';
import {
  SATELLITE_FIELDS, TEMPLATE_GROUP, TEMPLATE_TEXT, designFromTemplate, designHandoff, estimateTexts, fieldOrigin, newSatelliteId, problemTexts, satelliteChecks,
  type FieldGroup, type SatText, type SatelliteFigures,
} from '../../design/satellite-model';
import type { SatelliteDesign } from '../../design/satellite-spec';
import { isDesignOf, type DesignRecord } from '../../design/design-store';
import type { OrbitHandoff } from '../../orbit/handoff';
import { button, el, num } from '../orbit/dom';
import { ExploreStore, STORE_TEXTS } from './explore-store';
import { field, select } from './explore-level';
import { MENU_FIELD, camera, designDateField, engine, menu, numberField, refreshControls, sso } from './satellite-controls';
import { SECTION_KEY, sectionRows, type Section } from './satellite-figures';
import { figureTable, keepUnits, levelSign, markRefused, satTextList, sayFig, saySat, typeset } from './satellite-text';
import { defaultNameFor, type SatelliteWorkspace } from './satellite-workspace';
import { SatelliteFly, type LaunchMissionNow } from './satellite-fly';
import type { MissionDocument } from '../../config/mission-file';
import './satellite.css';

export interface SatelliteLevelHost {
  /** hand the design to the Orbit section in its own orbit (C1's hook), at the Explore level */
  toOrbit(h: OrbitHandoff): void;
  /** a rocket imported here (a file of the other kind): open it in the rocket designer, whose store says `message` */
  openRocket(record: DesignRecord<'vehicle'>, message: string): void;
  /** the Launch section's mission now: the vehicle "Fly it" offers first, its site and launch time */
  launchMission(): LaunchMissionNow;
  /** "Fly it": hand the design to the Launch section as its mission's satellite; false when it could not take it */
  fly(doc: MissionDocument): boolean;
}

/** The groups the Explore level shows, and each one's heading; the rest of the numbers are the bench's. */
const GROUPS: readonly { group: FieldGroup; key: string }[] = [
  { group: 'orbit', key: 'build.sat.g.orbit' },
  { group: 'bus', key: 'build.sat.g.bus' },
  { group: 'power', key: 'build.sat.g.power' },
  { group: 'propulsion', key: 'build.sat.g.propulsion' },
  { group: 'comms', key: 'build.sat.g.comms' },
  { group: 'payload', key: 'build.sat.g.payload' },
];
const SECTIONS: readonly Section[] = ['orbit', 'eclipse', 'power', 'dv', 'attitude', 'link', 'camera'];
const P = 'sx:';

/** The number boxes this design has here: no node time off a sun-synchronous orbit, no engine's or camera's without one. */
const fieldsOf = (d: SatelliteDesign): typeof SATELLITE_FIELDS => SATELLITE_FIELDS.filter((f) => f.explore
  && (f.path !== 'orbit.ltan' || d.orbit.sso) && (f.group !== 'propulsion' || !!d.propulsion) && (f.group !== 'payload' || !!d.payload));

/** The glance's figures a failure or a warning is about: they carry its sign. */
const SIGNED_BY = {
  power: ['build.sat.warn.power', 'build.sat.warn.mount', 'build.sat.warn.eccentricUp'],
  battery: ['build.sat.warn.battery', 'build.sat.warn.batteryUp', 'build.sat.warn.batteryDeep', 'build.sat.warn.batteryDeepUp', 'build.sat.warn.eccentricUp'],
  dv: ['build.sat.warn.dv', 'build.sat.warn.geoNoEngine'],
  link: ['build.sat.warn.linkNone', 'build.sat.warn.linkThin'],
  gsd: ['build.sat.warn.aperture'],
  dragArea: ['build.sat.warn.ballisticLow', 'build.sat.warn.ballisticHigh'],
} as const;

/** A method note's own line, which opens to the note. */
const NOTE_LINE: Readonly<Record<string, string>> = {
  'build.sat.est.dragArea': 'build.sat.line.dragArea', 'build.sat.est.power': 'build.sat.line.power', 'build.sat.est.powerUp': 'build.sat.line.power',
  'build.sat.est.arrayError': 'build.sat.line.arrayError', 'build.sat.est.torques': 'build.sat.line.torques', 'build.sat.est.link': 'build.sat.line.link',
  'build.sat.est.cycles': 'build.sat.line.cycles', 'build.sat.est.noEngine': 'build.sat.line.noEngine', 'build.sat.est.reentry': 'build.sat.line.reentry',
  'build.sat.est.geoKeeping': 'build.sat.line.geoKeeping', 'build.sat.est.camera': 'build.sat.line.camera', 'build.sat.est.eccentric': 'build.sat.line.eccentric',
  'build.sat.warn.cameraRate': 'build.sat.line.cameraRate',
};

/** "NAPA-2: 520 × 540 km, 97.5°": the label the Orbit section shows the hand-off under. */
export function orbitLabel(design: SatelliteDesign, fig: SatelliteFigures | null): string {
  const o = design.orbit;
  const i = fig ? fig.orbit.inclination.value * RAD : o.inclination;
  return t('build.sat.orbit.label', { name: design.name.trim() || design.template, pe: num(o.perigee / 1000), ap: num(o.apogee / 1000), i: num(i, 1), u: t('u.km') });
}

/** The design's shape: what decides which controls there are, and (T01) another design altogether or a lesson's locks. */
const shapeOf = (ws: SatelliteWorkspace): string => {
  const d = ws.design;
  return JSON.stringify([d.template, d.orbit.sso, !!d.propulsion, !!d.payload, ws.generation, ws.lessonDesk?.locked ?? null]);
};

export class SatelliteLevel {
  readonly root = el('div', 'bsat-grid');
  /** The id of the level's title, for the section's accessible name. */
  readonly titleId = 'bsat-title';
  private visible = false;
  private shape = '';
  private orbitMessage: string | null = null;
  private readonly head = el('header', 'bs-panel bsat-head');
  private readonly glance = el('section', 'bs-panel bsat-glance');
  private readonly controls = el('section', 'bs-panel bsat-controls');
  private readonly checks = el('section', 'bs-panel bsat-checks');
  private readonly figures = el('section', 'bs-panel bsat-figures');
  private readonly notes = el('section', 'bs-panel bsat-notes');
  /** "Send to Orbit" and "Fly it" */
  private readonly send = el('section', 'bs-panel bsat-send');
  /** the question before another template takes a changed design's place, beside the menu that asked it */
  private readonly ask = el('div', 'bsat-ask');
  private askedFrom: 'template' | 'again' = 'template';
  /** the method notes the student has opened, by their keys: a redraw keeps them open */
  private readonly opened = new Set<string>();
  /** the saved satellites; the requirements page asks it about the bench's design too (M-BUILD-007) */
  readonly store: ExploreStore<'satellite'>;
  /** "Fly it" in the Launch section (the integration of D06, map §2.6 c) */
  private readonly flyBox: SatelliteFly;

  constructor(private readonly ws: SatelliteWorkspace, private readonly host: SatelliteLevelHost) {
    this.store = new ExploreStore<'satellite'>({
      current: () => (this.ws.worked().issues.length ? null : { spec: this.ws.design, name: this.ws.design.name.trim(), recordId: this.ws.recordId }),
      saved: (recordId, name) => { this.ws.saved(recordId, name); this.renderHead(); },
      open: (record) => this.put(record),
      replacing: () => this.ws.own(),
      forgotten: (recordId) => { if (this.ws.recordId === recordId) this.ws.saved(null); },
      other: (record, message) => { if (isDesignOf(record, 'vehicle')) this.host.openRocket(record, message); },
      whyNot: () => {
        const { issues } = this.ws.worked();
        return issues.length ? t(issues.every((i) => i.path === 'name') ? 'build.sat.store.noName' : STORE_TEXTS.satellite.invalid) : null;
      },
      renamed: (recordId, name) => this.ws.renamed(recordId, name),
    }, undefined, 'satellite', STORE_TEXTS.satellite);
    this.flyBox = new SatelliteFly(this.ws, { launchMission: () => this.host.launchMission(), fly: (doc) => this.host.fly(doc) }, P);
    this.glance.setAttribute('aria-labelledby', 'bsat-glance-title');
    this.controls.setAttribute('aria-labelledby', 'bsat-controls-title');
    this.checks.setAttribute('aria-labelledby', 'bsat-checks-title');
    this.figures.setAttribute('aria-labelledby', 'bsat-figures-title');
    this.notes.setAttribute('aria-labelledby', 'bsat-notes-title');
    this.store.root.classList.add('bsat-store');
    // in the order a phone shows them, and the keyboard goes: what is wrong before the boxes, the reading after the figures
    this.root.append(this.head, this.glance, this.checks, this.controls, this.figures, this.notes, this.send, this.store.root);
    this.ws.subscribe(() => {
      if (!this.visible) return;
      if (shapeOf(this.ws) !== this.shape) this.rebuild();
      else this.refresh();
    });
  }

  /** On screen, in the interface language: everything drawn again, the saved designs read again. */
  show(): void {
    this.visible = true;
    this.ws.syncName();
    this.rebuild();
    void this.store.refresh();
  }

  hide(): void {
    this.visible = false;
  }

  /** A satellite file imported in the rocket designer, opened here as Open does (asked first over unsaved changes), and what the store says of it. */
  open(record: DesignRecord<'satellite'>, message?: string): void {
    void this.store.openRecord(record.id).then((opened) => { if (opened && message) this.store.announce('warn', message); });
  }

  /** A kept or imported satellite design, on the desk. */
  private put(record: DesignRecord<'satellite'>): void {
    this.orbitMessage = null;
    this.ws.replace({ design: structuredClone(record.design), recordId: record.id, defaultName: '' });
    if (this.visible) this.root.closest('.build-screen')?.scrollTo({ top: 0 });
  }

  /**
   * A template on the desk (the picker, "Start again from the template"): asked first over unsaved changes, as Open is
   * (M-BUILD-007), beside the control used (`from`), which has the keyboard again after the answer.
   */
  private pickTemplate(id: string, from: 'template' | 'again'): void {
    const name = defaultNameFor(id), gen = this.ws.generation;
    const go = (): void => {
      this.orbitMessage = null;
      this.ws.replace({ design: designFromTemplate(id, newSatelliteId(), name), recordId: null, defaultName: name });
    };
    if (!this.ws.own()) go();
    // the picker shows the design's template again until the answer
    else {
      this.askedFrom = from;
      this.rebuild();
      const back = (): void => this.root.querySelector<HTMLElement>(`[data-k="${P}${from}"]`)?.focus();
      void this.store.start(name, () => this.ws.generation === gen, go, { slot: this.ask, back });
    }
  }

  // ─── drawing ──────────────────────────────────────────────────────────────

  /** Run a redraw and put the keyboard back on the control it was on. */
  private keepFocus(redraw: () => void): void {
    const active = document.activeElement as HTMLElement | null;
    const key = active && this.root.contains(active) ? active.dataset.k ?? null : null;
    redraw();
    if (key && !this.root.contains(document.activeElement)) this.root.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`)?.focus();
  }

  private rebuild(): void {
    if (!this.visible) return;
    this.shape = shapeOf(this.ws);
    this.keepFocus(() => {
      this.renderHead();
      this.renderControls();
      this.refresh();
    });
  }

  private refresh(): void {
    if (!this.visible) return;
    this.keepFocus(() => {
      refreshControls(this.controls, this.ws.design, (p) => this.ws.locked(p));
      const { fig, issues } = this.ws.worked();
      for (const root of [this.head, this.controls]) markRefused(root, issues);
      const says = fig && !issues.length ? satelliteChecks(this.ws.design, fig) : [];
      this.renderGlance(says);
      this.renderChecks(says);
      this.renderFigures();
      this.renderNotes(says);
      this.renderSend();
      this.store.render();
    });
  }

  private renderHead(): void {
    const d = this.ws.design;
    const eyebrow = el('span', 'eyebrow bs-eyebrow', `${t('section.build')} · ${t('mode.explore')}`);
    const title = el('h1', 'bs-title', t('build.sat.title'));
    title.id = this.titleId;
    const text = el('div', 'bx-head-text');
    text.append(eyebrow, title, el('p', 'bs-lead', t('build.sat.lead')));

    // a design from before S20 Phase 5 keeps its own template in the list, so that the picker says what it started from
    const start = satelliteTemplateById(d.template), earlier = start?.group === 'earlier';
    const options = [...SATELLITE_TEMPLATES, ...(earlier ? [start] : [])].map((x) => ({
      // the closed picker shows no heading, and NAPA-2 is in both lists: the earlier one says so in its own name
      value: x.id, label: `${t(TEMPLATE_TEXT[x.id].name)}${x.group === 'earlier' ? ` · ${t('build.sat.tpl.earlierMark')}` : ''}`, group: t(TEMPLATE_GROUP[x.group]),
    }));
    const picker = select(`${P}template`, options, d.template, (id) => this.pickTemplate(id, 'template'));
    // T01: a design lesson starts where it says; "Start again" puts its start design back
    const lesson = this.ws.lessonDesk;
    picker.disabled = !!lesson;
    const name = el('input', 'bx-text');
    name.type = 'text';
    name.maxLength = 80;
    name.value = d.name;
    name.dataset.k = `${P}name`;
    name.dataset.path = 'name';
    name.addEventListener('input', () => this.ws.rename(name.value));
    const again = button('watch-btn', t(lesson ? 'lesson.strip.restart' : 'build.sat.startOver'),
      () => (this.ws.lessonDesk ? this.ws.restartLesson() : this.pickTemplate(this.ws.design.template, 'again')));
    again.dataset.k = `${P}again`;
    const row = el('div', 'bx-head-row');
    row.append(field(t('build.sat.template'), picker, 'bx-field bsat-template'), field(t('build.sat.name'), name, 'bx-field bx-name bsat-field'), again,
      designDateField(this.ws, P));
    (this.askedFrom === 'again' ? again : row.firstElementChild!).after(this.ask);
    const about = el('p', 'bsat-about', keepUnits([t(TEMPLATE_TEXT[d.template]?.about ?? 'build.sat.tpl.none'), ...(earlier ? [t('build.sat.tpl.earlier')] : [])].join(' ')));
    this.head.replaceChildren(text, row, about, el('p', 'bx-note small', `${t('build.sat.origin.legend')} ${t('build.sat.date.note')}`));
    if (lesson) this.head.append(el('p', 'bx-note bsat-lesson-note', t('lesson.design.deskNote')));
  }

  private renderControls(): void {
    const title = el('h2', 'bx-h2', t('build.sat.controls'));
    title.id = 'bsat-controls-title';
    const parts: HTMLElement[] = [title];
    const fields = fieldsOf(this.ws.design);
    for (const { group, key } of GROUPS) {
      const card = el('section', 'bx-card bsat-card');
      card.dataset.group = group;
      card.append(el('h3', 'bx-h3', t(key)));
      if (group === 'orbit') card.append(sso(this.ws, P));
      if (group === 'propulsion') card.append(engine(this.ws, P));
      if (group === 'payload') card.append(camera(this.ws, P));
      const grid = el('div', 'bsat-fields');
      grid.append(...fields.filter((f) => f.group === group).map((f) => numberField(this.ws, f, P)));
      if (group === 'power') grid.append(menu(this.ws, 'mount', P));
      if (group === 'comms') grid.append(menu(this.ws, 'station', P));
      if (grid.childElementCount) card.append(grid);
      parts.push(card);
    }
    parts.push(el('p', 'bx-note small', t('build.sat.moreAtEngineer')));
    this.controls.replaceChildren(...parts);
  }

  private renderGlance(says: readonly SatText[]): void {
    const { fig, issues, stale } = this.ws.worked();
    const title = el('h2', 'bx-h2', t('build.sat.glance'));
    title.id = 'bsat-glance-title';
    const parts: HTMLElement[] = [title];
    if (fig) {
      const rows: [string, string, (keyof typeof SIGNED_BY)?][] = [
        [t('build.sat.gl.mass'), sayFig(fig.mass.wet)],
        [t('build.sat.gl.eclipse'), sayFig(fig.eclipse.worst)],
        [t('build.sat.gl.power'), fig.power.margin ? sayFig(fig.power.margin) : '—', 'power'],
        [t('build.sat.gl.battery'), sayFig(fig.power.depth), 'battery'],
        [t('build.sat.gl.dv'), fig.dv.engine ? sayFig(fig.dv.margin) : t('build.sat.gl.noEngine'), 'dv'],
        [t('build.sat.gl.link'), sayFig(fig.link.margin), 'link'],
      ];
      if (fig.camera) rows.push([t('build.sat.gl.gsd'), sayFig(fig.camera.gsd), 'gsd']);
      rows.push([t('build.sat.gl.dragArea'), sayFig(fig.drag.area), 'dragArea']);
      const dl = el('dl', 'bx-summary bsat-summary');
      dl.append(...rows.map(([k, v, by]) => {
        const box = el('div', 'bx-sum'), value = el('dd', undefined, v);
        const of = by ? says.filter((s) => s.level !== 'note' && (SIGNED_BY[by] as readonly string[]).includes(s.key)) : [];
        if (of.length) value.prepend(levelSign(of.some((s) => s.level === 'fail') ? 'fail' : 'warn'));
        box.append(el('dt', undefined, k), value);
        return box;
      }));
      parts.push(dl);
    }
    const note = issues.length ? t('build.sat.refused') : stale ? t('build.sat.stale') : t('build.sat.glance.note', { date: this.ws.date });
    const p = el('p', `bx-note small${issues.length ? ' warn' : ''}`, note);
    p.setAttribute('role', 'status');
    parts.push(p);
    this.glance.classList.toggle('stale', stale || issues.length > 0);
    this.glance.replaceChildren(...parts);
  }

  /** What fails and what is thin, or that nothing is; while a figure is refused, what is refused. */
  private renderChecks(says: readonly SatText[]): void {
    const { fig, issues } = this.ws.worked();
    const title = el('h2', 'bx-h2', t('build.sat.checks'));
    title.id = 'bsat-checks-title';
    const parts: HTMLElement[] = [title];
    const faults = says.filter((s) => s.level !== 'note');
    if (issues.length) parts.push(satTextList(problemTexts(issues)));
    else if (faults.length) parts.push(satTextList(faults));
    else if (fig) parts.push(el('p', 'bx-clear', t('build.sat.checks.clear')));
    this.checks.replaceChildren(...parts);
  }

  /** What is an estimate: first which of the figures set here are, then how the rest is worked out, a line for each note, which opens. */
  private renderNotes(says: readonly SatText[]): void {
    const { fig, issues } = this.ws.worked();
    const d = this.ws.design;
    const title = el('h2', 'bx-h2', t('build.sat.estimates'));
    title.id = 'bsat-notes-title';
    const inputs = [...fieldsOf(d), MENU_FIELD.mount, MENU_FIELD.station];
    const guessed = inputs.filter((f) => fieldOrigin(d, f.path).kind === 'estimate');
    // names of the boxes, in the middle of a sentence
    const names = guessed.map((f) => t(f.key).replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase()));
    const values = { n: guessed.length, total: inputs.length, list: names.join(', ') };
    const parts: HTMLElement[] = [title, el('p', 'bx-note bsat-guessed', keepUnits(t(guessed.length ? 'build.sat.estimates.inputs' : 'build.sat.estimates.noInputs', values)))];
    if (fig && !issues.length) {
      const list = el('div', 'bsat-method');
      for (const s of [...estimateTexts(d, fig), ...says.filter((x) => x.level === 'note')]) {
        const note = el('details', 'bsat-note'), line = el('summary');
        line.append(typeset(saySat({ ...s, key: NOTE_LINE[s.key] ?? s.key })));
        line.dataset.k = `${P}note:${s.key}`;
        const body = el('p', 'bx-note');
        body.append(typeset(saySat(s)));
        note.append(line, body);
        note.open = this.opened.has(s.key);
        note.addEventListener('toggle', () => (note.open ? this.opened.add(s.key) : this.opened.delete(s.key)));
        list.append(note);
      }
      parts.push(el('h3', 'bx-h3', t('build.sat.method')), list);
    }
    this.notes.replaceChildren(...parts);
  }

  /** The two ways on from here: "Send to Orbit" and "Fly it". */
  private renderSend(): void {
    const { fig, issues } = this.ws.worked();
    this.flyBox.render(issues.length > 0 || !fig);
    this.send.replaceChildren(this.orbitBox(fig, issues.length > 0), this.flyBox.root);
  }

  /** "Send to Orbit": the design in its orbit in the Orbit section, with no launch. */
  private orbitBox(fig: SatelliteFigures | null, refused: boolean): HTMLElement {
    const box = el('div', 'bsat-orbit');
    const lead = el('p', 'bx-note');
    lead.append(typeset(t('build.sat.toOrbit.lead')));
    box.append(el('h3', 'bx-h3', t('build.sat.toOrbit.title')), lead);
    const go = button('watch-btn primary bx-fly-btn', `${t('build.sat.toOrbit')} ›`, () => this.toOrbit(fig));
    go.dataset.k = `${P}toOrbit`;
    go.disabled = refused || !fig;
    box.append(go);
    if (refused) box.append(el('p', 'bx-note warn', t('build.sat.toOrbit.blocked')));
    if (this.orbitMessage) {
      const p = el('p', 'bx-note bx-msg-error', this.orbitMessage);
      p.setAttribute('role', 'status');
      box.append(p);
    }
    return box;
  }

  private toOrbit(fig: SatelliteFigures | null): void {
    const d = this.ws.design;
    const h = designHandoff(d, this.ws.jd(), orbitLabel(d, fig));
    if (!h) {
      this.orbitMessage = t('build.sat.toOrbit.failed');
      this.renderSend();
      return;
    }
    this.orbitMessage = null;
    this.host.toOrbit(h);
  }

  private renderFigures(): void {
    const { fig, stale } = this.ws.worked();
    const title = el('h2', 'bs-fig-title', t('build.sat.fig.title'));
    title.id = 'bsat-figures-title';
    const parts: HTMLElement[] = [title];
    if (fig) {
      const grid = el('div', 'bsat-sections');
      for (const s of SECTIONS) {
        const rows = sectionRows(s, fig);
        if (!rows.length) continue;
        const card = el('section', 'bsat-section');
        card.append(el('h3', 'bx-h3', t(SECTION_KEY[s])), figureTable(rows));
        grid.append(card);
      }
      parts.push(grid);
    }
    this.figures.classList.toggle('stale', stale);
    this.figures.replaceChildren(...parts);
  }
}
