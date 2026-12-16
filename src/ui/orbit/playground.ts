/**
 * The Orbit section's playground (roadmap O01): one orbit, three ways of
 * looking at it — in 3-D about the Earth, as its track on the ground, and
 * Newton's cannon, where an orbit comes from — at the section's three levels:
 *
 * - Watch: a narrated tour (src/orbit/tour.ts), step by step, nothing to set;
 * - Explore: the orbit's shape by its perigee and apogee, its plane by i, Ω
 *   and ω, Kepler's three laws as numbers that can be checked on screen;
 * - Engineer: the classical elements themselves, the secular drift J2 gives
 *   the node and the perigee, and the repeat-ground-track design of an
 *   Earth-observation orbit.
 *
 * The thin DOM part: the physics is src/orbit/kepler.ts, the rules of the
 * sliders and the tour src/orbit/playground-model.ts, the drawings
 * src/render/orbit-view.ts and the two canvases beside this file. It is
 * drawn over the launch scene like the landing page, with its own animation
 * loop that runs only while it is on screen; a flight left running in the
 * Launch section carries on underneath.
 */
import { designRefText } from '../design-ref-text';
import { t, getLang } from '../../i18n';
import { MU_EARTH, R_EARTH, RAD } from '../../physics/constants';
import { julianDate } from '../../physics/orbital';
import type { EarthTextures } from '../../render/scene';
import { OrbitView } from '../../render/orbit-view';
import { route, type AppLevel, type AppRoute } from '../app-mode';
import { SECTION_PLANS, BUILT_ITEMS } from '../section-plan';
import { hitsEarth, isBound, nodeLocalTimeAtFrame, orbitFacts, orbitFromState, stateAt, type Orbit, type OrbitState } from '../../orbit/kepler';
import { footprintAngle } from '../../orbit/applications';
import { PLAYGROUND_PRESET_IDS, presetOrbit } from '../../orbit/presets';
import { TOUR, type TourView } from '../../orbit/tour';
import { SKY_TOUR, type SkyTourStep } from '../../orbit/sky-tour';
import {
  PG_DEFAULT_PRESET, PG_DEFAULT_WARP, PG_LIMITS, PG_WARPS, REPEAT_LIMITS, appsOnOrbit, flownAt, handoffEntry, entryStateAfter, handoffOrbit, heldFromHandoff, lifetimeHandoffWithPlan, linearScale,
  logScale, orbitPath, playgroundLifetimeCraft, repeatCount, repeatGroundTrack, eoRepeatRevs, thaiInSky, tourSetup, withApsis, type HeldHandoff, type SliderScale,
} from '../../orbit/playground-model';
import { isPlan, porkchop, stateOnPlan, usesVerifiedGrid, type Plan, type PlanError } from '../../orbit/maneuvers';
import { loadPlannerJobs } from './oe4/runner';
import {
  defaultSettings, makePlan, porkchopAxes, porkchopMinimum, rendezvousTarget, type ManeuverSettings, type PlannerKind,
} from '../../orbit/maneuver-setup';
import type { OrbitGhost, OrbitMarker } from '../../render/orbit-view';
import { kindName, maneuverControls, planTable, type CraftSource, type ManeuverPanelHost } from './maneuver-panel';
import { openFinite } from './maneuver-dialog';
import { plannerWords, slot } from './oe4/title';
import {
  adoptBlock, budgetFor, craftAfter, craftFromHandoff, craftProblem, defaultCraft, reachedState, type Budget, type Craft,
} from '../../orbit/budget';
import type { Vec3 } from '../../physics/vec3';
import { handoffFromState } from '../../orbit/handoff';
import { MANEUVER_LIMITS } from '../../orbit/maneuver-setup';
import { appsControls, appsResults, type AppsHost } from './applications-panel';
import { commsReport, defaultApps, eoReport, thaiOrbit, type AppKind, type AppSettings } from '../../orbit/applications-setup';
import { thaiSatelliteById } from '../../data/thai-satellites';
import type { TrackOverlay } from './ground-track';
import { PorkchopView, type PorkchopData } from './porkchop-view';
import type { OrbitHandoff } from '../../orbit/handoff';
import { GroundTrackView } from './ground-track';
import { Field, altKm, button, clockText, deg, el, hhmm, km, num, plain, sci, span } from './dom';
import { keepUnits } from '../keep-units';
import { CannonView } from './cannon-view';
import { RealSky } from './sky-panel';
import { CASE_FOCUS, type CaseId, type CaseLessonState } from '../../worksheets/case-ids';
import type { CaseSource } from '../../worksheets/cases';
import type { DataProvider } from '../../provider/data-provider';

export interface PlaygroundHost {
  go(route: AppRoute): void;
  /** P07: the lifetime analysis, on the orbit handed on from a flight */
  lifetime(handoff: OrbitHandoff, opener: HTMLElement | null): void;
  /** the Earth's textures, shared with the launch scene */
  textures(): Promise<EarthTextures> | null;
  /** the flat map of the Earth for the ground track */
  mapUrl: string;
  /** R02: where datasets come from, in the data mode chosen */
  data(): DataProvider;
}

/** R02: what the playground shows — its own orbit, or the real satellites */
type PgMode = 'orbit' | 'sky';

/** The playground's views: the tour's three, and the Engineer's porkchop plot (O02). */
type PgView = TourView | 'porkchop';
const VIEWS: readonly PgView[] = ['3d', 'track', 'cannon', 'porkchop'];
const VIEW_GLYPH: Record<PgView, string> = { '3d': '◍', track: '⌇', cannon: '⤻', porkchop: '▦' };
const VIEW_KEY: Record<PgView, string> = { '3d': 'pg.view.3d', track: 'pg.view.track', cannon: 'pg.view.cannon', porkchop: 'pg.view.porkchop' };
const VIEW_LABEL: Record<PgView, string> = {
  '3d': 'pg.view.3dLabel', track: 'pg.view.trackLabel', cannon: 'pg.view.cannonLabel', porkchop: 'pg.view.porkchopLabel',
};
/** O02's colours: the orbit before, a transfer, the orbit after, a target; and the burns */
const PLAN_COLORS = { start: 0x5f8f86, transfer: 0x6ec8ff, final: 0x7ddba0, target: 0xc3a6ff, burn: 0xefa47e };
/** the preset select's entries that are not presets */
const CUSTOM = 'custom', HANDOFF = 'handoff';

const angle = { min: 0, max: 2 * Math.PI };
const incl = { min: 0, max: Math.PI };
const plannerWord = (key: keyof typeof plannerWords) => plannerWords[key][slot[getLang()]];

export class OrbitPlayground {
  private level: AppLevel = 'explore';
  private visible = false;
  private view: PgView = '3d';
  private jd0 = julianDate(new Date());
  private orbit: Orbit = presetOrbit(PG_DEFAULT_PRESET, this.jd0);
  private presetId: string = PG_DEFAULT_PRESET;
  /**
   * PA-P, Task 3: the state the orbit came in as when that state is a physical (osculating) one: a flight's end state
   * or a real satellite's SGP4 point, m and m/s, at the Julian date it came in. Null for every other way in (preset,
   * typed fields, the repeat tool, a design, a Thai satellite, the tour), for an edit of the elements and for an
   * adopted manoeuvre plan: then the orbit's elements are the mean ones. Read only by `openLifetime`; nothing the
   * playground draws or prints reads it.
   */
  private entryState: { r: Vec3; v: Vec3; jd: number } | null = null;
  private j2 = false;
  private sectors = false;
  /** orbit time, s after the orbit's epoch */
  private time = 0;
  private playing = true;
  private warp = PG_DEFAULT_WARP;
  /** Newton's cannon: the shot and how long since it left the barrel, s */
  private cannon = { speed: 7000, altitude: 200e3, elevation: 0 };
  private cannonClock = 0;
  /** the Watch tour's step; −1 is the orbit a flight handed on, when there is one */
  private tourIndex = 0;
  private handoff: OrbitHandoff | null = null;
  private handoffNote: string | null = null;

  private orbitView: OrbitView | null = null;
  private orbitViewFailed = false;
  /** Engineer: the repeat-ground-track tool's inputs and its last answer */
  private rep = { revs: 143, days: 10, sso: true, open: false, note: '', warn: false };
  /** O02: the maneuver chosen, when its plan starts (s after the orbit's epoch), and the plan it makes */
  private maneuver: ManeuverSettings | null = null;
  private planStart = 0;
  private plan: Plan | PlanError | null = null;
  /** O02: a rendezvous's target, and its porkchop plot (worked out when wanted) */
  private target: Orbit | null = null;
  private porkchopData: PorkchopData | null = null;
  private porkchopKey = '';
  private readonly porkchopView: PorkchopView;
  private gridJob: AbortController | null = null;
  private gridState: 'busy' | 'stopped' | 'failed' | null = null;
  private searchBest = false;
  private readonly searchNote = el('div','pg-search');
  private finiteDialog: HTMLDialogElement | null = null;
  private receipt: Craft | null = null;
  /** O03: whose tanks the plans are budgeted against: none, the flight's spacecraft's, or one set by hand */
  private craftSource: CraftSource = 'none';
  private ownCraft: Craft = defaultCraft();
  private launchCraft: Craft | null = null;
  /** O04: the application chosen, and its results' place in the facts panel (refreshed as the satellite moves) */
  private apps: AppSettings | null = null;
  private appsBox: HTMLElement | null = null;
  /** the plan's segment on screen, to redraw the facts when a burn is made */
  private shownSegment = 0;
  private spiralFactsTick = 0;
  private readonly track: GroundTrackView;
  private readonly cannonView: CannonView;
  /** R02: the real satellites, and the speed the playground's own clock had before them */
  private mode: PgMode = 'orbit';
  private readonly sky: RealSky;
  private skyEntered = false;
  private orbitWarp = PG_DEFAULT_WARP;
  private raf = 0;
  private last = 0;
  private liveTick = 0;

  // the parts of the page
  private readonly controls = el('aside', 'pg-panel pg-controls');
  private readonly facts = el('aside', 'pg-panel pg-facts');
  private readonly stage = el('div', 'pg-stage');
  private readonly tabs = el('div', 'pg-tabs');
  private readonly views = el('div', 'pg-views');
  private readonly canvases: Record<PgView, HTMLCanvasElement>;
  private readonly hint = el('p', 'pg-hint');
  private readonly tour = el('div', 'pg-tour');
  private readonly timebar = el('div', 'pg-timebar');
  private readonly playBtn = el('button', 'pg-play');
  private readonly warpSel = el('select', 'pg-warp');
  private readonly clock = el('span', 'pg-clock');
  private readonly date = el('span', 'pg-date');
  /** the readouts that move with the satellite, refreshed a few times a second */
  private live: { alt?: HTMLElement; speed?: HTMLElement; period?: HTMLElement; nu?: HTMLElement; latlon?: HTMLElement; ltan?: HTMLElement } = {};
  private fields: Record<string, Field> = {};
  private readonly ro: ResizeObserver | null;

  constructor(private readonly root: HTMLElement, private readonly host: PlaygroundHost) {
    root.classList.add('orbit-pg');
    // The launch scene's camera takes every press on the viewport and captures
    // the pointer to drag with it (src/render/cameras.ts). That capture took the
    // drag away from the 3-D view's own canvas, which never saw a move, and the
    // click away from the porkchop plot. The scene is covered here; keep the
    // press, as the Build screen does (src/ui/build/build-screen.ts).
    root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.canvases = {
      '3d': el('canvas', 'pg-canvas pg-canvas-3d'),
      track: el('canvas', 'pg-canvas pg-canvas-track'),
      cannon: el('canvas', 'pg-canvas pg-canvas-cannon'),
      porkchop: el('canvas', 'pg-canvas pg-canvas-porkchop'),
    };
    this.canvases['3d'].tabIndex = 0;
    this.track = new GroundTrackView(this.canvases.track, host.mapUrl);
    this.cannonView = new CannonView(this.canvases.cannon);
    this.cannonView.aim(this.cannon.altitude, this.cannon.elevation);
    this.porkchopView = new PorkchopView(this.canvases.porkchop, (dep, tof) => this.pickTransfer(dep, tof));
    this.sky = new RealSky({
      level: () => this.level,
      provider: () => host.data(),
      // the Watch tour's card reads the sky too (P2.5)
      refresh: () => { if (this.mode === 'sky') { this.renderControls(); this.renderFacts(); if (this.level === 'watch') this.renderTour(); } },
      refreshFacts: () => { if (this.mode === 'sky') this.renderFacts(); },
      toPlayground: (orbit, label) => this.fromSky(orbit, label),
      // on a phone the view is above the panel: bring it into sight
      showMap: () => { this.setView('track'); this.views.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
    });
    this.tabs.setAttribute('role', 'tablist');
    this.views.append(...VIEWS.map((v) => this.canvases[v]), this.hint);
    // the tour card is over the view on a wide screen and under it on a phone (playground.css)
    const area = el('div', 'pg-area');
    area.append(this.views, this.tour);
    this.playBtn.type = 'button';
    this.playBtn.addEventListener('click', () => this.setPlaying(!this.playing));
    this.warpSel.addEventListener('change', () => { this.warp = Number(this.warpSel.value); });
    const reset = button('pg-reset', '⟲', () => this.resetClock());
    reset.dataset.role = 'reset';
    const readout = el('span', 'pg-readout');
    readout.append(this.clock, this.date);
    this.timebar.append(this.playBtn, this.warpSel, reset, readout);
    this.stage.append(this.tabs, area, this.timebar);
    const grid = el('div', 'pg-grid');
    grid.append(this.controls, this.stage, this.facts);
    root.replaceChildren(grid);
    this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
    this.ro?.observe(this.views);
    this.render();
  }

  /** Show the playground at a level, and run its clock. */
  show(level: AppLevel): void {
    if (level !== 'engineer') this.finiteDialog?.close();
    if (level !== 'engineer') this.sky.closeTool();
    const entering = !this.visible || level !== this.level;
    if (level === 'watch' && (entering || this.level !== 'watch')) this.applyTourStep();
    if (level !== 'engineer' && this.view === 'porkchop') this.view = '3d';
    // the Watch level is the tour: its last steps are real satellites (P2.5), the rest are the playground's
    if (level === 'watch' && this.mode === 'sky' && !this.skyStep()) this.leaveSky();
    // Lambert's rendezvous is the Engineer's: the other levels have no control to clear it with
    if (level !== 'engineer' && this.maneuver?.kind === 'rendezvous') { this.maneuver = null; this.replan(); }
    this.level = level;
    this.visible = true;
    this.root.dataset.level = level;
    if (entering) this.render();
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame((now) => this.frame(now));
    }
  }

  /** Off screen: the clock stops, nothing is drawn. */
  hide(): void {
    this.finiteDialog?.close();
    this.stopSearch();
    this.sky.closeTool();
    this.visible = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  applyLanguage(): void {
    this.finiteDialog?.close();
    this.showSearchStatus();
    this.sky.closeTool();
    this.render();
  }

  /** R02: the data mode changed: the catalogue is loaded again, from the new source. */
  dataChanged(): void {
    this.sky.reset();
    if (this.mode === 'sky' && this.visible) this.render();
  }

  // ─── the real satellites (R02) ────────────────────────────────────────────

  private setMode(mode: PgMode): void {
    if (mode === this.mode) return;
    if (mode === 'orbit') { this.leaveSky(); this.render(); this.resize(); return; }
    this.stopSearch();
    this.mode = 'sky';
    this.orbitWarp = this.warp;
    // real time, from now the first time
    this.warp = 1;
    this.playing = true;
    if (!this.skyEntered) { this.sky.now(); this.skyEntered = true; }
    if (this.view !== '3d' && this.view !== 'track') this.view = '3d';
    // the playground's plan is not the real satellites': they draw their own (P2.5)
    this.orbitView?.setGhosts([]);
    this.orbitView?.setMarkers([]);
    this.orbitView?.setTarget(null);
    this.sky.forgetViews();
    this.render();
    this.resize();
  }

  private leaveSky(): void {
    this.sky.closeTool();
    this.mode = 'orbit';
    this.warp = this.orbitWarp;
    this.orbitView?.setPoints(null);
    this.orbitView?.setOrbit(this.orbit, true);
    this.syncGhosts();
  }

  /** A real satellite's orbit, as it is now, put in the playground to plan from. */
  private fromSky(orbit: Orbit, label: string): void {
    this.leaveSky();
    this.maneuver = null;
    this.jd0 = orbit.jd0;
    this.time = 0;
    this.planStart = 0;
    // a real orbit drifts with the Earth's bulge
    this.j2 = true;
    this.skyLabel = label;
    this.setOrbit(orbit);
    // the orbit is the Kepler ellipse through SGP4's point at this instant: a physical state (`orbitFromState` gives back the state it came from)
    this.entryState = entryStateAfter('sky', orbit);
    this.orbitView?.setOrbit(this.orbit, true);
    this.render();
    this.resize();
  }

  /** the real satellite whose orbit the playground holds, for its facts' heading */
  private skyLabel: string | null = null;

  private modeSwitch(): HTMLElement {
    const box = el('div', 'pg-modes');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', t('sky.modes'));
    for (const [mode, key] of [['orbit', 'sky.mode.orbit'], ['sky', 'sky.mode.sky']] as const) {
      const b = button('pg-mode', t(key), () => this.setMode(mode));
      b.setAttribute('aria-pressed', String(this.mode === mode));
      box.append(b);
    }
    return box;
  }

  /**
   * S03: the orbit handed on from a flight ("Continue in Orbit"), or none,
   * with the reason. A new one is put in the playground at once — that is
   * what the button asked for — and at the Watch level it is the tour's
   * first card.
   */
  setHandoff(handoff: OrbitHandoff | null, note: string | null = null): void {
    const fresh = handoff !== null && handoff !== this.handoff;
    this.handoff = handoff;
    this.handoffNote = note;
    if (fresh) {
      // audit 2026-09-27 A6: out of the real satellites, if the playground was left on them, and nothing kept about another satellite
      const entry = handoffEntry({ mode: this.mode, apps: this.apps });
      if (entry.leaveSky) this.leaveSky();
      this.apps = entry.apps;
      this.skyLabel = entry.skyLabel;
      // O03: the spacecraft that flew, with what is left in its tanks
      this.launchCraft = craftFromHandoff(handoff);
      this.craftSource = this.launchCraft ? 'launch' : this.craftSource === 'launch' ? 'none' : this.craftSource;
      this.loadHandoff();
      // framed on the new orbit, as "Show this orbit" does
      this.orbitView?.setOrbit(this.orbit, true);
      this.tourIndex = -1;
    }
    this.render();
  }

  /** Withdraw a directly placed design only while it is still the one on file. Keep any work on its trajectory. */
  withdrawDesign(handoff: OrbitHandoff): void {
    if (handoff !== this.handoff || !this.fromDesign()) return;
    if (this.presetId === HANDOFF) this.presetId = CUSTOM;
    if (this.tourIndex === -1) this.tourIndex = 0;
    this.setHandoff(null);
  }

  /**
   * What the playground holds of the hand-off it was given (`heldFromHandoff`),
   * for a sender to check what arrived; null with none, or once another orbit
   * is shown.
   */
  heldHandoff(): HeldHandoff | null {
    return this.handoff && this.presetId === HANDOFF ? heldFromHandoff(this.handoff, this.orbit, this.craft, this.launchCraft) : null;
  }

  /**
   * D06: the orbit handed on is a designed satellite's, sent from the Build
   * section with no launch (`handoffFromDesign`: no mission, no vehicle), so
   * it is not called "your launch".
   */
  private fromDesign(): boolean {
    const o = this.handoff?.origin;
    return !!o && o.mission === null && o.vehicleName === '';
  }

  private loadHandoff(): void {
    if (!this.handoff) return;
    this.orbit = handoffOrbit(this.handoff);
    // a flight's end state is a physical state; a design's is a container of its elements
    this.entryState = entryStateAfter('handoff', this.handoff);
    this.apps = appsOnOrbit(this.apps);
    this.jd0 = this.orbit.jd0;
    this.presetId = HANDOFF;
    this.time = 0;
    this.planStart = 0;
    if (this.view === 'cannon') this.view = '3d';
    this.replan();
  }

  // ─── the model ────────────────────────────────────────────────────────────

  /** M-ORBIT-002: `thaiId` names the Thai satellite only when `next` is the orbit made from it. */
  private setOrbit(next: Orbit, source: string | { cutoff: Pick<OrbitState,'r'|'v'> } = CUSTOM, thaiId: string | null = null): void {
    this.orbit = next;
    // Lifetime converts a physical Cowell cutoff to mean elements once.
    // Presets, edits and adopted impulsive plans already supply mean elements.
    this.entryState = typeof source === 'string' ? entryStateAfter('edit', null) : { ...source.cutoff, jd:next.jd0 };
    this.apps = appsOnOrbit(this.apps, thaiId);
    this.presetId = typeof source === 'string' ? source : CUSTOM;
    this.replan();
    this.syncFields();
    this.renderFacts();
    this.renderPresetSelect();
  }

  private choosePreset(id: string): void {
    this.skyLabel = null;
    if (id === HANDOFF) { this.loadHandoff(); this.orbitView?.setOrbit(this.orbit, true); this.render(); return; }
    if (id === CUSTOM) return;
    this.jd0 = julianDate(new Date());
    this.time = 0;
    this.planStart = 0;
    // a sun-synchronous orbit is one only with the Earth's bulge turning it
    if (id === 'sso') this.j2 = true;
    this.setOrbit(presetOrbit(id, this.jd0), id);
    this.orbitView?.setOrbit(this.orbit, true);
    this.render();
  }

  private setView(view: PgView): void {
    if (view === this.view) return;
    if (this.mode === 'sky' && view !== '3d' && view !== 'track') return;
    this.view = view;
    if (view === 'porkchop') this.refreshPorkchop();
    this.render();
    this.resize();
  }

  private setPlaying(on: boolean): void {
    this.playing = on;
    this.syncTimebar();
  }

  private resetClock(): void {
    if (this.mode === 'sky') this.sky.now();
    else if (this.view === 'cannon') this.cannonClock = 0;
    else this.time = 0;
  }

  /** The Watch tour's step among the real satellites, if it is one (P2.5): they follow the playground's. */
  private skyStep(): SkyTourStep | null {
    return this.tourIndex >= TOUR.length ? SKY_TOUR[this.tourIndex - TOUR.length] ?? null : null;
  }

  /** Into the real satellites, now, for a tour step or a case lesson: the playground's own drawing put aside. */
  private enterSkyNow(): void {
    if (this.mode !== 'sky') {
      this.stopSearch();
      this.mode = 'sky';
      this.orbitWarp = this.warp;
      this.orbitView?.setGhosts([]);
      this.orbitView?.setMarkers([]);
      this.orbitView?.setTarget(null);
      this.sky.forgetViews();
    }
    this.skyEntered = true;
    this.sky.now();
  }

  /**
   * A case lesson (E03 track 6): Real satellites, at the case's satellite,
   * view and tool (src/worksheets/case-ids.ts), in real time. The level is
   * the route's (Explore or Engineer: the Watch level is the tour).
   */
  openCase(id: CaseId): void {
    const f = CASE_FOCUS[id];
    this.enterSkyNow();
    this.sky.focusCase(id);
    this.view = f.view;
    this.warp = 1;
    this.playing = true;
    this.render();
    this.resize();
  }

  /** The data a case sheet is worked from, as Real satellites has them once its catalogue is in. */
  caseInput(): Promise<CaseSource> {
    return this.sky.caseInput();
  }

  /** The case lesson open now, if any (its answer key waits until it is answered). */
  lessonCase(state: CaseLessonState | null): void {
    this.sky.setLessonCase(state);
  }

  private applyTourStep(): void {
    const sky = this.skyStep();
    if (sky) {
      this.enterSkyNow();
      this.sky.showForTour(sky.group, sky.satnum);
      this.view = sky.view;
      this.warp = sky.warp;
      this.playing = true;
      return;
    }
    if (this.mode === 'sky') this.leaveSky();
    if (this.tourIndex === -1 && this.handoff) {
      this.maneuver = null;
      this.loadHandoff();
      this.warp = PG_DEFAULT_WARP;
      this.playing = true;
      this.orbitView?.setOrbit(this.orbit, true);
      return;
    }
    if (this.tourIndex < 0) this.tourIndex = 0;
    const step = TOUR[this.tourIndex];
    const setup = tourSetup(step, julianDate(new Date()));
    this.view = setup.view;
    this.warp = setup.warp;
    this.sectors = setup.sectors;
    this.j2 = setup.j2;
    this.playing = true;
    if (setup.orbit) {
      this.orbit = setup.orbit;
      this.entryState = entryStateAfter('tour', null);
      this.apps = appsOnOrbit(this.apps);
      this.jd0 = setup.orbit.jd0;
      this.presetId = step.preset ?? CUSTOM;
      this.time = 0;
    }
    this.maneuver = setup.maneuver && setup.orbit ? { ...defaultSettings(setup.maneuver.kind, setup.orbit), ...setup.maneuver } : null;
    this.planStart = 0;
    this.replan();
    if (setup.orbit) this.orbitView?.setOrbit(this.orbit, true);
    if (setup.cannon) {
      this.cannon = { speed: setup.cannon.speed, altitude: setup.cannon.altitude, elevation: 0 };
      this.cannonView.aim(this.cannon.altitude, 0);
      this.cannonView.fire(this.cannon.speed);
      this.cannonClock = 0;
    }
  }

  private stepTour(delta: number): void {
    const first = this.handoff ? -1 : 0;
    const next = Math.min(TOUR.length + SKY_TOUR.length - 1, Math.max(first, this.tourIndex + delta));
    if (next === this.tourIndex) return;
    this.tourIndex = next;
    this.applyTourStep();
    this.render();
    this.resize();
  }

  private fire(): void {
    this.cannonView.aim(this.cannon.altitude, this.cannon.elevation);
    this.cannonView.fire(this.cannon.speed);
    this.cannonClock = 0;
    this.playing = true;
    this.syncTimebar();
    this.renderFacts();
  }

  // ─── drawing ──────────────────────────────────────────────────────────────

  private frame(now: number): void {
    this.raf = requestAnimationFrame((n) => this.frame(n));
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.mode === 'sky') { this.skyFrame(dt); return; }
    if (this.playing) {
      if (this.view === 'cannon') this.cannonClock += dt * this.warp;
      else this.time += dt * this.warp;
    }
    const flown = this.flownAt(this.time);
    if (this.view === '3d') {
      const v = this.orbitView;
      if (v) {
        v.setOptions({ sectors: this.sectors, engineer: this.level === 'engineer', j2: this.j2 });
        v.setOrbit(flown.orbit);
        v.update(flown.local);
        v.setTarget(this.target ? stateAt(this.target, this.time, this.j2).r : null);
        v.render();
      }
    } else if (this.view === 'track') {
      this.track.draw((tt) => this.stateNow(tt), this.time, this.orbit.jd0 + this.time / 86400, orbitFacts(flown.orbit, this.j2).nodalPeriod, this.trackOverlay(flown.orbit));
    } else if (this.view === 'porkchop') {
      this.porkchopView.draw();
    } else {
      this.cannonView.draw(this.cannonClock, dt);
    }
    // a burn made, or the spiral wound on: what the orbit is has changed
    if (flown.index !== this.shownSegment || (flown.index < 0 && (this.spiralFactsTick -= dt) <= 0)) {
      this.shownSegment = flown.index;
      this.spiralFactsTick = 1;
      if (this.view !== 'cannon') this.renderFacts();
    }
    this.liveTick -= dt;
    if (this.liveTick <= 0) {
      this.liveTick = 0.2;
      this.updateLive();
    }
  }

  /** R02: a frame of the real satellites. */
  private skyFrame(dt: number): void {
    if (this.playing) this.sky.advance(dt * this.warp);
    // Refresh still needs the live clock. Skip the covered scene and its live
    // readouts while comparing, including the 2-D ground track.
    if (this.sky.comparing) { this.liveTick = 0; return; }
    if (this.view === '3d' && this.orbitView) this.sky.draw3d(this.orbitView, dt);
    else if (this.view === 'track') this.sky.drawTrack(this.track, dt);
    this.liveTick -= dt;
    if (this.liveTick <= 0) {
      this.liveTick = 0.2;
      this.updateLive();
    }
  }

  private resize(): void {
    const w = this.views.clientWidth, h = this.views.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.orbitView?.resize(w, h);
  }

  /**
   * The 3-D view is made the first time it is wanted: one more WebGL
   * context, only if needed. Where WebGL is off, the other two views still
   * work and the 3-D tab says why it is empty.
   */
  private ensureOrbitView(): void {
    if (this.orbitView || this.orbitViewFailed) return;
    try {
      this.orbitView = new OrbitView(this.canvases['3d'], this.host.textures());
      this.syncGhosts();
      this.orbitView.setOrbit(this.orbit, true);
      this.resize();
    } catch {
      this.orbitViewFailed = true;
    }
  }

  /**
   * The Orbit section's one shortcut, from the app's key handler: Space
   * pauses and resumes the clock — except on a control that Space itself
   * activates, or inside a dialog.
   */
  onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName ?? '';
    if (e.key !== ' ' || ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A', 'SUMMARY'].includes(tag) || target?.closest('dialog')) return;
    e.preventDefault();
    this.setPlaying(!this.playing);
  }

  // ─── the maneuver planner (O02) ───────────────────────────────────────────

  private get activePlan(): Plan | null {
    return this.plan && isPlan(this.plan) ? this.plan : null;
  }

  /** Where the satellite is at `t`: along the plan when there is one. */
  private stateNow(t: number): OrbitState {
    const p = this.activePlan;
    return p ? stateOnPlan(p, t, this.j2) : stateAt(this.orbit, t, this.j2);
  }

  /** The orbit flown at `t`, the time along it, and which of the plan's segments it is (−1 while spiralling). */
  private flownAt(t: number): { orbit: Orbit; local: number; index: number } {
    return flownAt(this.activePlan, this.orbit, t, this.j2);
  }

  /** Plan again from the settings, the start orbit and the plan's start time. */
  private replan(best = false): void {
    this.gridJob?.abort();
    this.gridJob = null;
    this.gridState = null;
    this.receipt = null;
    const m = this.maneuver;
    this.target = m?.kind === 'rendezvous' ? rendezvousTarget(m,this.orbit) : null;
    if (m && this.target && usesVerifiedGrid(this.orbit,this.target,this.j2)) {
      this.plan = null;
      this.searchBest = best;
      this.gridState = 'busy';
      const key = this.gridKey();
      if (key !== this.porkchopKey) this.porkchopData = null;
      void this.planRendezvous(m,this.target,key);
    } else {
      this.plan = m ? makePlan(m,this.orbit,this.planStart,this.j2) : null;
      if (this.view !== 'porkchop') this.porkchopData = null;
    }
    this.syncPlan();
  }

  private syncPlan(): void {
    this.shownSegment = this.flownAt(this.time).index;
    this.syncGhosts();
    if (this.view === 'porkchop') this.refreshPorkchop();
    this.showSearchStatus();
  }

  private gridKey() {
    return JSON.stringify([this.orbit,this.target,this.planStart,this.j2]);
  }

  private stopSearch(): void {
    if (!this.gridJob) return;
    this.gridJob.abort();
    this.gridJob = null;
    this.gridState = 'stopped';
    this.showSearchStatus();
  }

  private showSearchStatus(): void {
    const box = this.searchNote;
    box.replaceChildren();
    if (this.target && usesVerifiedGrid(this.orbit,this.target,this.j2)) {
      box.append(el('p','pg-tool-lead',plannerWord(this.j2 ? 'j2note' : 'gridNote')));
      if (this.gridState) {
        const status = el('p','pg-note',plannerWord(this.gridState));
        status.setAttribute('role','status');
        box.append(status,this.gridJob
          ? button('watch-btn pg-stop-search',plannerWord('cancel'),() => this.stopSearch())
          : button('watch-btn pg-retry-search',plannerWord('retry'),() => {
            this.replan(this.searchBest);
            this.renderFacts();
          }));
      }
    }
    if (this.view === 'porkchop') this.renderViewHint();
  }

  private async planRendezvous(m: ManeuverSettings, target: Orbit, key: string) {
    const job = this.gridJob = new AbortController();
    const best = this.searchBest;
    try {
      const { runOrbitTool } = await loadPlannerJobs();
      if (this.gridJob !== job) return;
      const r = await runOrbitTool({
        kind:'rendezvous', chaser:this.orbit, target, j2:this.j2, start:this.planStart,
        dep:m.dep, tof:m.tof, search:best ? 'best' : this.porkchopData ? 'point' : 'grid',
      },job.signal,x => {
        const label = this.searchNote.querySelector('[role=status]');
        if (job === this.gridJob && label) label.textContent = plannerWord('busy')+' '+Math.round(x*100)+'%';
      });
      if (this.gridJob !== job) return;
      if (r.grid) {
        this.porkchopKey = key;
        this.porkchopData = { ...porkchopAxes(this.orbit,target), grid:r.grid, chosen:null };
      }
      this.plan = r.plan;
      this.gridState = null;
      if (best) this.maneuver = { ...m, dep:r.dep, tof:r.tof };
    } catch {
      if (this.gridJob !== job) return;
      this.gridState = 'failed';
    }
    this.gridJob = null;
    this.syncPlan();
    if (best && this.plan) this.renderControls();
    this.renderFacts();
  }

  /** The plan's other orbits and its burns, in the 3-D view. */
  private syncGhosts(): void {
    const v = this.orbitView;
    if (!v) return;
    const ghosts: OrbitGhost[] = [], markers: OrbitMarker[] = [];
    const p = this.activePlan;
    if (p) {
      const last = p.segments.length - 1;
      p.segments.forEach((seg, k) => {
        const color = k === 0 ? PLAN_COLORS.start : k === last ? PLAN_COLORS.final : PLAN_COLORS.transfer;
        ghosts.push({ points: orbitPath(seg.orbit), color, dashed: k > 0, closed: seg.orbit.e < 1 });
      });
      if (p.spiral) {
        // the spiral as the circles it winds through
        for (let k = 1; k < 8; k++) {
          const s = stateOnPlan(p, p.spiral.t0 + (k / 8) * p.spiral.duration, this.j2);
          ghosts.push({ points: orbitPath(orbitFromState(s.r, s.v, this.orbit.jd0), 128), color: PLAN_COLORS.transfer, dashed: true, closed: true });
        }
      }
      p.burns.forEach((b, k) => markers.push({ position: stateOnPlan(p, b.t, this.j2).r, label: String(k + 1), color: PLAN_COLORS.burn }));
    }
    if (this.target) ghosts.push({ points: orbitPath(this.target), color: PLAN_COLORS.target, dashed: true, closed: true });
    v.setGhosts(ghosts);
    v.setMarkers(markers);
  }

  /** Work the porkchop plot out again when its inputs have changed (a rendezvous only). */
  private refreshPorkchop(): void {
    const m = this.maneuver;
    if (!m || m.kind !== 'rendezvous' || !this.target) {
      this.porkchopData = null;
      this.porkchopView.set(null);
      return;
    }
    const key = this.gridKey();
    if (key !== this.porkchopKey || !this.porkchopData) {
      if (usesVerifiedGrid(this.orbit,this.target,this.j2)) {
        this.porkchopView.set(null);
        return;
      }
      const { deps, tofs } = porkchopAxes(this.orbit, this.target);
      const grid = porkchop(this.orbit, this.target, deps.map((d) => this.planStart + d), tofs, this.j2);
      this.porkchopData = { deps, tofs, grid, chosen: null };
      this.porkchopKey = key;
    }
    const verified = usesVerifiedGrid(this.orbit,this.target,this.j2);
    this.porkchopData = { ...this.porkchopData, verified,
      chosen: verified && !this.activePlan ? null : { dep: m.dep, tof: m.tof } };
    this.porkchopView.set(this.porkchopData);
  }

  /** A point of the porkchop plot chosen: plan that transfer. */
  private pickTransfer(dep: number, tof: number): void {
    if (!this.maneuver) return;
    this.maneuver = { ...this.maneuver, dep, tof };
    this.replan();
    this.renderControls();
    this.renderFacts();
  }

  /** Loading the experiment has no effect on the plan or tanks. Commit
   * only the validated cutoff the user chose from this snapshot. */
  private inspectBurns(): void {
    if (this.finiteDialog?.open) return;
    const orbit = this.orbit, plan = this.activePlan, source = this.craftSource;
    const craft = this.craft ?? this.ownCraft, j2 = this.j2;
    const dialog = openFinite({
      epoch: orbit.jd0, planStart:this.planStart, selected: !!this.maneuver, plan, target:this.target ?? undefined,
      planName: this.maneuver ? kindName(this.maneuver.kind) : '',
      craft, locked:source === 'launch', j2,
      apply: (flight, engine, model, current) => {
        if (!isBound(flight.final) || !dialog.open || this.finiteDialog !== dialog || this.orbit !== orbit ||
            !this.visible || this.mode !== 'orbit' || this.level !== 'engineer') return false;
        if (current && (!plan || plan !== this.activePlan || this.craftSource !== source ||
            (this.craft ?? this.ownCraft) !== craft || this.j2 !== j2 || model !== j2)) return false;
        const fromFlight = current && source === 'launch';
        const budget = budgetFor(flight,fromFlight ? craft : engine);
        if (!budget.enough) return false;
        const after = craftAfter(budget);
        if (fromFlight) this.launchCraft = after;
        else { this.craftSource = 'own'; this.ownCraft = after; }
        this.maneuver = null;
        this.time = this.planStart = 0;
        this.playing = false;
        this.j2 = model;
        this.skyLabel = null;
        if (this.view === 'porkchop' || this.view === 'cannon') this.view = '3d';
        this.jd0 = flight.final.jd0;
        this.setOrbit(flight.final,{ cutoff:flight.end });
        this.receipt = after;
        this.orbitView?.setOrbit(this.orbit,true);
        this.render();
        return true;
      },
    });
    this.finiteDialog = dialog;
    dialog.addEventListener('close', () => {
      if (this.finiteDialog !== dialog) return;
      this.finiteDialog = null;
      if (this.visible && this.orbit !== orbit) this.controls.querySelector<HTMLButtonElement>('.pg-finite')?.focus();
    }, { once:true });
  }

  private readonly maneuverHost: ManeuverPanelHost = {
    level: () => this.level,
    openFinite: () => this.inspectBurns(),
    receipt: () => this.receipt ? `${plannerWord('mass')} ${num(this.receipt.mass,3)} kg · ${plannerWord('reserve')} ${num(this.receipt.propellant,3)} kg` : '',
    startPlane: () => ({ i:this.orbit.i, raan:this.orbit.raan }),
    searchStatus: () => this.searchNote,
    settings: () => this.maneuver,
    choose: (kind: PlannerKind | null) => {
      this.maneuver = kind ? defaultSettings(kind, this.orbit) : null;
      // O03: a spiral at the acceleration the spacecraft's own engine gives it
      const craft = this.craft;
      if (this.maneuver && kind === 'spiral' && craft && craft.thrust > 0) {
        const L = MANEUVER_LIMITS.accel;
        this.maneuver.accel = Math.min(L.max, Math.max(L.min, craft.thrust / craft.mass));
      }
      this.planStart = this.time;
      if (kind === 'rendezvous' && !this.j2) {
        // start from the cheapest transfer on the plot
        this.replan();
        this.refreshPorkchop();
        const best = this.porkchopData ? porkchopMinimum(this.porkchopData.grid) : null;
        if (best && this.porkchopData && this.maneuver) this.maneuver = { ...this.maneuver, dep: this.porkchopData.deps[best.i], tof: this.porkchopData.tofs[best.j] };
      }
      this.replan(kind === 'rendezvous' && this.j2);
      // stand back far enough to see the whole plan
      this.orbitView?.frameOrbit();
      this.renderControls();
      this.renderFacts();
    },
    change: (patch: Partial<ManeuverSettings>) => {
      const before = this.maneuver;
      if (!before) return;
      this.maneuver = { ...before, ...patch };
      this.replan();
      this.renderFacts();
      // a burn added, taken away or moved to another kind of point changes which fields there are
      const nodes = patch.nodes;
      if (!!before.targetPlane !== !!this.maneuver.targetPlane ||
          (nodes && (nodes.length !== before.nodes.length || nodes.some((n, k) => n.point !== before.nodes[k]?.point)))) this.renderControls();
    },
    replanNow: () => {
      this.planStart = this.time;
      this.replan();
      this.renderFacts();
    },
    adopt: () => {
      const p = this.activePlan;
      // audit 2026-09-27 A2, A3: no orbit to carry on from for a spacecraft that cannot be one, or cannot fly the plan
      if (!p || adoptBlock(p, this.time, this.craft)) return;
      // O03: the spacecraft carries on lighter by what the plan burned
      const budget = this.budget;
      if (budget) {
        const after = craftAfter(budget);
        if (this.craftSource === 'launch') this.launchCraft = after; else if (this.craftSource === 'own') this.ownCraft = after;
      }
      const at = Math.max(this.time, p.arrival);
      const s = this.stateNow(at);
      this.maneuver = null;
      this.time = 0;
      this.planStart = 0;
      this.setOrbit(orbitFromState(s.r, s.v, this.orbit.jd0 + at / 86400));
      this.jd0 = this.orbit.jd0;
      this.orbitView?.setOrbit(this.orbit, true);
      this.render();
    },
    adoptReached: () => {
      const p = this.activePlan, budget = this.budget;
      const s = p && budget ? reachedState(p, budget, this.j2) : null;
      if (!s || !budget) return;
      // audit 2026-09-27 A3: the tanks dry, the spacecraft coasts on the orbit it has then, to the clock if that is later
      const after = craftAfter(budget);
      if (this.craftSource === 'launch') this.launchCraft = after; else if (this.craftSource === 'own') this.ownCraft = after;
      let orbit = orbitFromState(s.r, s.v, this.orbit.jd0 + s.t / 86400);
      const at = Math.max(this.time, s.t);
      if (at > s.t) {
        const c = stateAt(orbit, at - s.t, this.j2);
        orbit = orbitFromState(c.r, c.v, this.orbit.jd0 + at / 86400);
      }
      this.maneuver = null;
      this.time = 0;
      this.planStart = 0;
      this.setOrbit(orbit);
      this.jd0 = this.orbit.jd0;
      this.orbitView?.setOrbit(this.orbit, true);
      this.render();
    },
    showPorkchop: () => this.setView('porkchop'),
    craft: () => ({
      source: this.craftSource, own: this.ownCraft, fromLaunch: this.launchCraft,
      launchHasNoEngine: !!this.handoff && !this.launchCraft, chosen: this.craft, fromDesign: this.fromDesign(),
    }),
    setCraft: (source: CraftSource, own?: Partial<Craft>) => {
      const changedSource = source !== this.craftSource;
      this.craftSource = source;
      if (own) this.ownCraft = { ...this.ownCraft, ...own };
      this.renderFacts();
      // the own spacecraft's fields appear or go
      if (changedSource) this.renderControls();
    },
    budget: () => this.budget,
  };

  // ─── what satellites are for (O04) ─────────────────────────────────────────

  /** The application's results for the orbit flown now, or null with none chosen. */
  private appsSection(): HTMLElement | null {
    const a = this.apps;
    if (!a || this.level === 'watch') return null;
    const s = this.stateNow(this.time);
    const { orbit: flown, index } = this.flownAt(this.time);
    const thai = a.thaiId ? thaiSatelliteById(a.thaiId) ?? null : null;
    const ltan = nodeLocalTimeAtFrame(s.raan, this.orbit.jd0 + this.time / 86400);
    return appsResults(this.appsHost, a, {
      comms: a.kind === 'comms' ? commsReport(a, s) : null,
      // M-ORBIT-002: the Thai satellite's repeat describes its own orbit only, not one a planned burn has left
      eo: a.kind === 'eo' ? eoReport(a, flown, s, this.j2, eoRepeatRevs(a, index, this.j2), ltan) : null,
      thai,
    });
  }

  /** What the application draws on the ground track. */
  private trackOverlay(flown: Orbit): TrackOverlay {
    const a = this.apps;
    if (!a) return {};
    const station = a.kind === 'thai' ? undefined : { lat: a.station.lat, lon: a.station.lon };
    if (a.kind === 'comms') {
      const r = this.stateNow(this.time).r;
      return { station, footprint: footprintAngle(Math.hypot(r.x, r.y, r.z), a.minElevation) };
    }
    if (a.kind === 'eo') return { station, swath: eoReport(a, flown, this.stateNow(this.time), this.j2, null, 0).swath };
    return {};
  }

  private readonly appsHost: AppsHost = {
    level: () => this.level,
    apps: () => this.apps,
    choose: (kind: AppKind | null) => {
      // the station and the rest are kept from one application to another
      this.apps = kind ? { ...(this.apps ?? defaultApps(kind)), kind } : null;
      // looking at the ground: the map shows the station, the footprint and the swath
      if (kind === 'comms' || kind === 'eo') this.view = 'track';
      this.render();
      this.resize();
    },
    change: (patch: Partial<AppSettings>) => {
      if (!this.apps) return;
      const before = this.apps;
      this.apps = { ...before, ...patch };
      this.renderFacts();
      // a field appears or goes: a custom station's coordinates, the optics
      if (patch.stationId !== undefined && (patch.stationId === 'custom') !== (before.stationId === 'custom')) this.renderControls();
      if ('optics' in patch && !!patch.optics !== !!before.optics) this.renderControls();
    },
    showThai: (id: string) => {
      const sat = thaiSatelliteById(id);
      if (!sat || !this.apps) return;
      this.maneuver = null;
      this.jd0 = julianDate(new Date());
      this.time = 0;
      this.planStart = 0;
      // a low orbit is sun-synchronous only with the bulge turning it; a geostationary one stands still without
      this.j2 = sat.orbit.kind === 'leo';
      this.setOrbit(thaiOrbit(sat, this.jd0), CUSTOM, id);
      this.orbitView?.setOrbit(this.orbit, true);
      this.render();
    },
    // M-ORBIT-001: the same satellite where it is now, in real time, as a case lesson opens one
    showInSky: (id: string) => {
      const f = thaiInSky(id);
      if (!f) return;
      this.enterSkyNow();
      this.sky.showForTour(f.group, f.satnum);
      if (this.view !== '3d' && this.view !== 'track') this.view = '3d';
      this.warp = 1;
      this.playing = true;
      this.render();
      this.resize();
    },
  };

  /** O03: the spacecraft chosen for the budget, with an engine; null with none. */
  private get craft(): Craft | null {
    return this.craftSource === 'launch' ? this.launchCraft : this.craftSource === 'own' ? this.ownCraft : null;
  }

  /** O03: the plan against the chosen spacecraft's tanks; none for a spacecraft that cannot be one (audit 2026-09-27 A2). */
  private get budget(): Budget | null {
    const p = this.activePlan, c = this.craft;
    return p && c && !craftProblem(c) ? budgetFor(p, c) : null;
  }

  /**
   * O03: the lifetime analysis (P07) on the orbit flown now, with the
   * spacecraft in it — the flight's, lighter by what the plans burned, or,
   * with none from a flight, an estimate the dialog lets the user change.
   */
  private openLifetime(opener: HTMLElement): void {
    // with a plan active (not adopted): the entry state's conversion before its first burn, else the plan's Kepler state (mean)
    const s = lifetimeHandoffWithPlan(this.orbit, this.time, this.j2, this.entryState, this.activePlan);
    const f = orbitFacts(this.flownAt(this.time).orbit, false);
    this.host.lifetime(handoffFromState({
      r: s.r, v: s.v, jd: s.jd, elements: s.elements, spacecraft: playgroundLifetimeCraft(this.handoff, this.craft),
      label: t('pg.life.label', { pe: num(f.perigeeAlt / 1000), ap: num(f.apogeeAlt / 1000), i: num(this.flownAt(this.time).orbit.i * RAD, 1), u: t('u.km') }),
    }), opener);
  }

  // ─── the page ─────────────────────────────────────────────────────────────

  private render(): void {
    this.root.dataset.level = this.level;
    this.root.dataset.view = this.view;
    this.root.setAttribute('aria-label', t('pg.title'));
    if (this.view === '3d') this.ensureOrbitView();
    this.renderTabs();
    for (const v of VIEWS) {
      this.canvases[v].hidden = v !== this.view || (v === '3d' && this.orbitViewFailed);
      this.canvases[v].setAttribute('aria-label', t(VIEW_LABEL[v]));
      this.canvases[v].setAttribute('role', 'img');
    }
    this.renderViewHint();
    this.renderControls();
    this.renderFacts();
    this.renderTour();
    this.renderTimebar();
  }

  private renderViewHint(): void {
    const noPorkchop = this.view === 'porkchop' && !this.porkchopData;
    // over the porkchop plot the hint says only why it is empty; what it shows is said beside the rendezvous's settings
    this.hint.textContent = this.view === '3d' ? (this.orbitViewFailed ? t('pg.webgl') : t('pg.hint.3d'))
      : noPorkchop ? (this.gridState ? plannerWord(this.gridState) : t('pc.none')) : '';
    this.hint.classList.toggle('warn', (this.view === '3d' && this.orbitViewFailed) || noPorkchop);
    this.hint.hidden = this.view !== '3d' && !noPorkchop;
  }

  private renderTabs(): void {
    this.tabs.setAttribute('aria-label', t('pg.views'));
    const shown = VIEWS.filter((v) => (this.mode === 'sky' ? v === '3d' || v === 'track' : v !== 'porkchop' || this.level === 'engineer'));
    this.tabs.replaceChildren(...shown.map((v) => {
      const b = button('pg-tab', '', () => this.setView(v));
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(v === this.view));
      const glyph = el('span', 'pg-tab-glyph', VIEW_GLYPH[v]);
      glyph.setAttribute('aria-hidden', 'true');
      b.append(glyph, el('span', undefined, t(VIEW_KEY[v])));
      return b;
    }));
  }

  private renderTimebar(): void {
    this.warpSel.setAttribute('aria-label', t('pg.warp'));
    this.warpSel.replaceChildren(...PG_WARPS.map((w) => {
      const o = el('option', undefined, `${num(w)}×`);
      o.value = String(w);
      return o;
    }));
    const reset = this.timebar.querySelector<HTMLButtonElement>('[data-role="reset"]')!;
    const resetLabel = t(this.mode === 'sky' ? 'sky.now' : 'pg.reset');
    reset.title = resetLabel;
    reset.setAttribute('aria-label', resetLabel);
    this.syncTimebar();
  }

  private syncTimebar(): void {
    this.playBtn.textContent = this.playing ? '❚❚' : '▶';
    this.playBtn.title = this.playing ? t('pg.pause') : t('pg.play');
    this.playBtn.setAttribute('aria-label', this.playBtn.title);
    if (!PG_WARPS.includes(this.warp)) this.warp = PG_DEFAULT_WARP;
    this.warpSel.value = String(this.warp);
  }

  private presetSelect: HTMLSelectElement | null = null;

  private renderPresetSelect(): void {
    const sel = this.presetSelect;
    if (!sel) return;
    const option = ([v, label]: [string, string]): HTMLOptionElement => {
      const o = el('option', undefined, label);
      o.value = v;
      return o;
    };
    const group = (label: string, opts: [string, string][]): HTMLOptGroupElement => {
      const g = el('optgroup');
      g.label = label;
      g.append(...opts.map(option));
      return g;
    };
    // R3.5: carrying on from a flight and putting a craft in an orbit are different things, and say so
    const placed: [string, string][] = PLAYGROUND_PRESET_IDS.map((id) => [id, t(`orbit.${id}.name`)]);
    placed.push([CUSTOM, t('pg.preset.custom')]);
    const groups: HTMLOptGroupElement[] = [];
    if (this.handoff && !this.fromDesign()) groups.push(group(t('pg.group.continue'), [[HANDOFF, t('pg.preset.handoff')]]));
    else if (this.handoff) placed.unshift([HANDOFF, t('build.sat.orbit.from')]);
    groups.push(group(t('pg.group.place'), placed));
    sel.replaceChildren(...groups);
    sel.value = this.presetId;
  }

  private renderControls(): void {
    const box = this.controls;
    box.replaceChildren();
    const head = el('div', 'pg-panel-head');
    head.append(el('span', 'eyebrow', t('section.orbit')),
      el('h1', 'pg-title', t(this.mode === 'sky' ? 'sky.title' : this.view === 'cannon' ? 'pg.cannon.title' : 'pg.title')));
    box.append(head);
    this.fields = {};
    this.presetSelect = null;
    if (this.level !== 'watch') box.append(this.modeSwitch());
    if (this.mode === 'sky') { box.append(this.sky.controls()); return; }
    if (this.view === 'cannon') { this.renderCannonControls(box); return; }

    const presetLabel = el('label', 'pg-preset');
    presetLabel.append(el('span', undefined, t('pg.preset')));
    const sel = el('select');
    sel.addEventListener('change', () => this.choosePreset(sel.value));
    presetLabel.append(sel);
    this.presetSelect = sel;
    this.renderPresetSelect();
    box.append(presetLabel);

    const engineer = this.level === 'engineer';
    const set = (patch: Partial<Orbit>) => { this.setOrbit({ ...this.orbit, ...patch }); };
    const fields = el('div', 'pg-fields');
    if (engineer) {
      this.fields.a = new Field(t('pg.a'), t('u.km'), logScale(PG_LIMITS.a.min, PG_LIMITS.a.max), km.show, km.read, 1, PG_LIMITS.a, (a) => set({ a }));
      this.fields.e = new Field(t('pg.e'), '', linearScale(PG_LIMITS.e.min, PG_LIMITS.e.max), plain.show, plain.read, 4, PG_LIMITS.e, (e) => set({ e }));
    } else {
      const alt = PG_LIMITS.altitude;
      const limits = { min: R_EARTH + alt.min, max: R_EARTH + alt.max };
      const scale = logScale(limits.min - R_EARTH, limits.max - R_EARTH);
      // the scale runs on altitude; the field holds a radius so the number box reads in altitude
      const radial: SliderScale = { toValue: (p) => R_EARTH + scale.toValue(p), toPosition: (v) => scale.toPosition(v - R_EARTH) };
      this.fields.perigee = new Field(t('pg.perigee'), t('u.km'), radial, altKm.show, altKm.read, 0, limits,
        (r) => this.setOrbit(withApsis(this.orbit, 'perigee', r - R_EARTH)));
      this.fields.apogee = new Field(t('pg.apogee'), t('u.km'), radial, altKm.show, altKm.read, 0, limits,
        (r) => this.setOrbit(withApsis(this.orbit, 'apogee', r - R_EARTH)));
    }
    this.fields.i = new Field(t('pg.i'), '°', linearScale(incl.min, incl.max), deg.show, deg.read, engineer ? 2 : 1, incl, (i) => set({ i }));
    this.fields.raan = new Field(t('pg.raan'), '°', linearScale(angle.min, angle.max), deg.show, deg.read, engineer ? 2 : 1, angle, (raan) => set({ raan }));
    this.fields.argp = new Field(t('pg.argp'), '°', linearScale(angle.min, angle.max), deg.show, deg.read, engineer ? 2 : 1, angle, (argp) => set({ argp }));
    if (engineer) {
      this.fields.m0 = new Field(t('pg.m0'), '°', linearScale(angle.min, angle.max), deg.show, deg.read, 2, angle, (m0) => set({ m0 }));
    }
    fields.append(...Object.values(this.fields).map((f) => f.root));
    box.append(fields);
    this.syncFields();

    const toggles = el('div', 'pg-toggles');
    toggles.append(
      this.toggle(t('pg.j2'), this.j2, (on) => { this.j2 = on; this.replan(); this.renderFacts(); }, t('pg.j2.note')),
      this.toggle(t('pg.sectors'), this.sectors, (on) => { this.sectors = on; }, t('pg.sectors.note')),
    );
    box.append(toggles);
    box.append(maneuverControls(this.maneuverHost));
    box.append(appsControls(this.appsHost));
    if (engineer) box.append(this.repeatTool());
    box.append(this.handoffBlock());
  }

  private toggle(label: string, on: boolean, change: (on: boolean) => void, note?: string): HTMLElement {
    const row = el('label', 'pg-toggle');
    const input = el('input');
    input.type = 'checkbox';
    input.checked = on;
    input.addEventListener('change', () => change(input.checked));
    const text = el('span', 'pg-toggle-text');
    text.append(el('strong', undefined, label));
    if (note) text.append(el('small', undefined, note));
    row.append(input, text);
    return row;
  }

  /** Put the orbit's values on the sliders, without firing them. */
  private syncFields(): void {
    const o = this.orbit, f = this.fields;
    f.a?.set(o.a);
    f.e?.set(o.e);
    f.perigee?.set(o.a * (1 - o.e));
    f.apogee?.set(o.a * (1 + o.e));
    f.i?.set(o.i);
    f.raan?.set(o.raan);
    f.argp?.set(o.argp);
    f.m0?.set(((o.m0 % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
  }

  /**
   * Engineer: the circular orbit whose track repeats after N revolutions in
   * D days — how an Earth-observation satellite's height is chosen. The
   * repeat condition is J2's (src/orbit/kepler.ts), so the answer turns J2 on.
   */
  private repeatTool(): HTMLElement {
    const r = this.rep;
    const box = el('details', 'pg-tool');
    box.open = r.open;
    box.addEventListener('toggle', () => { r.open = box.open; });
    box.append(el('summary', undefined, t('pg.rep.title')));
    const row = el('div', 'pg-tool-row');
    // M-ORBIT-008: a count that is not a whole number in range is said beside its field and the last good one kept; no search runs on it
    const bad = new Set<keyof typeof REPEAT_LIMITS>();
    const input = (label: string, field: keyof typeof REPEAT_LIMITS): void => {
      const wrap = el('label');
      const i = el('input');
      const { min, max } = REPEAT_LIMITS[field];
      i.type = 'number'; i.min = String(min); i.max = String(max); i.step = '1'; i.value = String(r[field]);
      const why = el('span', 'pg-warn pg-field-invalid', t('pg.rep.invalid', { min: num(min), max: num(max) }));
      why.hidden = true;
      i.addEventListener('input', () => {
        const v = repeatCount(i.value, field);
        if (v === null) bad.add(field); else { bad.delete(field); r[field] = v; }
        why.hidden = v !== null;
        i.setAttribute('aria-invalid', String(v === null));
        go.disabled = bad.size > 0;
      });
      wrap.append(el('span', undefined, label), i, why);
      row.append(wrap);
    };
    input(t('pg.rep.revs'), 'revs');
    input(t('pg.rep.days'), 'days');
    const out = el('p', 'pg-tool-out', r.note);
    out.setAttribute('aria-live', 'polite');
    out.classList.toggle('warn', r.warn);
    const go = button('watch-btn primary', t('pg.rep.apply'), () => {
      if (bad.size > 0) return;
      const found = repeatGroundTrack(r.revs, r.days, r.sso, this.orbit.i);
      if (!found) {
        r.note = t('pg.rep.none');
        r.warn = true;
        out.textContent = r.note;
        out.classList.add('warn');
        return;
      }
      r.note = t('pg.rep.found', { revs: num(r.revs), days: num(r.days), alt: num((found.a - R_EARTH) / 1000, 1), i: num(found.i * RAD, 3) });
      r.warn = false;
      this.j2 = true;
      this.jd0 = julianDate(new Date());
      this.time = 0;
      this.setOrbit({ ...this.orbit, a: found.a, e: 0, i: found.i, m0: 0, jd0: this.jd0 });
      this.orbitView?.setOrbit(this.orbit, true);
      this.render();
    });
    box.append(el('p', 'pg-tool-lead', t('pg.rep.lead')), row,
      this.toggle(t('pg.rep.sso'), r.sso, (on) => { r.sso = on; }), go, out);
    return box;
  }

  /** S03: the orbit a flight handed on — what it is, put it back on, and how long it lasts. */
  private handoffBlock(): HTMLElement {
    const box = el('section', 'pg-handoff');
    box.append(el('span', 'eyebrow', t(this.fromDesign() ? 'build.sat.orbit.from' : 'handoff.eyebrow')));
    const h = this.handoff;
    if (!h) {
      box.append(el('p', 'pg-handoff-empty', this.handoffNote ?? t('handoff.none')));
      return box;
    }
    // W: a designed satellite's orbit keeps its figures with their units ("540 | km" broke at 1440 px)
    box.append(el('p', 'pg-handoff-label', keepUnits(h.label)));
    // R3.5: a continuation or an orbit placed directly, in words
    box.append(el('p', 'pg-handoff-kind', t(this.fromDesign() ? 'pg.handoff.designNote' : 'pg.handoff.flightNote')));
    // R3.1: the user's design it is, and which revision
    if (h.origin.design) box.append(el('p', 'pg-handoff-design', t('handoff.design', { design: designRefText(h.origin.design) })));
    const dl = el('dl', 'pg-dl');
    // O03: as it is now — lighter by whatever the plans flown from it burned
    const kg = t('u.kg'), craft = this.launchCraft;
    const mass = craft?.mass ?? h.spacecraft.mass;
    // Rounding a small, directly placed satellite to whole kilograms hides the design change.
    const rows: [string, string][] = [[t('handoff.mass'), `${num(mass, this.fromDesign() && mass < 10 ? 2 : 0)} ${kg}`]];
    if (craft) rows.push([t('handoff.propellant'), `${num(craft.propellant)} ${kg}`]);
    for (const [k, v] of rows) dl.append(el('dt', undefined, k), el('dd', undefined, v));
    box.append(dl);
    const actions = el('div', 'pg-actions');
    if (this.presetId !== HANDOFF) actions.append(button('watch-btn', t('pg.handoff.load'), () => this.choosePreset(HANDOFF)));
    const life = button('watch-btn', t('life.button'), () => this.host.lifetime(h, life));
    actions.append(life);
    box.append(actions);
    return box;
  }

  private renderCannonControls(box: HTMLElement): void {
    box.append(el('p', 'pg-lead', t('pg.cannon.lead')));
    const c = this.cannon;
    const speed = new Field(t('pg.cannon.speed'), t('u.ms'), linearScale(PG_LIMITS.cannonSpeed.min, PG_LIMITS.cannonSpeed.max), plain.show, plain.read, 0,
      PG_LIMITS.cannonSpeed, (v) => { this.cannon.speed = v; this.renderFacts(); });
    const alt = new Field(t('pg.cannon.altitude'), t('u.km'), logScale(PG_LIMITS.cannonAltitude.min, PG_LIMITS.cannonAltitude.max), km.show, km.read, 0,
      PG_LIMITS.cannonAltitude, (v) => { this.cannon.altitude = v; this.cannonView.aim(v, this.cannon.elevation); this.renderFacts(); });
    speed.set(c.speed);
    alt.set(c.altitude);
    const fields = el('div', 'pg-fields');
    fields.append(speed.root, alt.root);
    if (this.level === 'engineer') {
      const elev = new Field(t('pg.cannon.elevation'), '°', linearScale(PG_LIMITS.cannonElevation.min, PG_LIMITS.cannonElevation.max), deg.show, deg.read, 1,
        PG_LIMITS.cannonElevation, (v) => { this.cannon.elevation = v; this.cannonView.aim(this.cannon.altitude, v); });
      elev.set(c.elevation);
      fields.append(elev.root);
    }
    box.append(fields);
    const actions = el('div', 'pg-actions');
    actions.append(
      button('watch-btn primary pg-fire', t('pg.cannon.fire'), () => this.fire()),
      button('watch-btn', t('pg.cannon.clear'), () => { this.cannonView.clear(); this.renderFacts(); }),
    );
    box.append(actions);
  }

  private renderFacts(): void {
    const box = this.facts;
    box.replaceChildren();
    // the Watch level has no side panels: its readouts are the tour card's, kept live through a burn (M-ORBIT-003)
    if (this.level === 'watch') return;
    this.live = {};
    if (this.mode === 'sky') { box.append(this.sky.facts()); this.appendComingNext(box); return; }
    if (this.view === 'cannon') { this.renderCannonFacts(box); this.appendComingNext(box); return; }
    if (this.plan && this.maneuver) box.append(planTable(this.maneuverHost, this.plan, this.maneuver, this.time));
    this.appsBox = this.appsSection();
    if (this.appsBox) box.append(this.appsBox);
    const o = this.flownAt(this.time).orbit, f = orbitFacts(o, this.j2), engineer = this.level === 'engineer';
    const km = t('u.km'), kms = t('u.kms');
    box.append(el('h2', 'pg-facts-title', t('pg.facts')));
    // R02: the orbit a real satellite was on, at the moment it was brought here
    if (this.skyLabel && this.presetId === CUSTOM) box.append(el('p', 'pg-note', t('sky.fromSky', { name: this.skyLabel })));
    if (hitsEarth(o)) box.append(el('p', 'pg-warn', t('pg.crash')));
    const dl = el('dl', 'pg-dl');
    const row = (k: string, v: string): HTMLElement => {
      const dd = el('dd', undefined, v);
      dl.append(el('dt', undefined, k), dd);
      return dd;
    };
    this.live.alt = row(t('pg.f.altNow'), '');
    this.live.speed = row(t('pg.f.speedNow'), '');
    row(t('pg.f.period'), span(f.period));
    row(t('pg.f.apsides'), `${num(f.perigeeAlt / 1000)} × ${num(f.apogeeAlt / 1000)} ${km}`);
    row(t('pg.f.vApsides'), `${num(f.vPerigee / 1000, 3)} / ${num(f.vApogee / 1000, 3)} ${kms}`);
    row(t('pg.f.revsPerDay'), num(f.revsPerDay, 2));
    if (engineer) {
      this.live.nu = row(t('pg.f.nu'), '');
      this.live.latlon = row(t('pg.f.latlon'), '');
      row(t('pg.f.nodal'), `${num(f.nodalPeriod, 1)} ${t('u.s')}`);
      row(t('pg.f.energy'), `${num(f.energy / 1e6, 3)} ${t('u.MJkg')}`);
      row(t('pg.f.h'), `${num(f.h / 1e6)} ${t('u.km2s')}`);
      row(t('pg.f.raanDot'), `${num(f.raanDot * RAD * 86400, 4)} °/${t('pg.unit.day')}`);
      row(t('pg.f.argpDot'), `${num(f.argpDot * RAD * 86400, 4)} °/${t('pg.unit.day')}`);
      row(t('pg.f.shift'), `${num(f.trackShift * RAD, 2)}° · ${num((f.trackShift * R_EARTH) / 1000)} ${km}`);
      this.live.ltan = row(t('pg.f.ltan'), '');
      row(t('pg.f.sso'), f.sunSynchronous ? t('pg.yes') : t('pg.no'));
    }
    box.append(dl);
    if (engineer && !this.j2) box.append(el('p', 'pg-note', t('pg.f.twoBody')));
    // O03: how long this orbit lasts, for any orbit in the playground
    if (!hitsEarth(o) && o.e < 1) {
      const life = button('watch-btn pg-life-btn', t('life.button'), () => this.openLifetime(life));
      box.append(life);
    }

    // Kepler's three laws, each with this orbit's own numbers
    const laws = el('div', 'pg-laws');
    const law = (title: string, text: string) => {
      const card = el('section', 'pg-law');
      card.append(el('h3', undefined, title), el('p', undefined, text));
      laws.append(card);
    };
    law(t('pg.k1.title'), t('pg.k1.text', { e: num(o.e, 4), c: num((o.a * o.e) / 1000) }));
    law(t('pg.k2.title'), t('pg.k2.text', { A: num(f.arealVelocity / 1e6) }));
    law(t('pg.k3.title'), t('pg.k3.text', { k: sci(f.keplerConstant * 1e9), T: span(f.period), a: num(o.a / 1000) }));
    box.append(el('h2', 'pg-facts-title', t('pg.kepler')), laws);
    this.appendComingNext(box);
    this.updateLive();
  }

  private renderCannonFacts(box: HTMLElement): void {
    const r0 = R_EARTH + this.cannon.altitude;
    box.append(el('h2', 'pg-facts-title', t('pg.cannon.facts')));
    const dl = el('dl', 'pg-dl');
    dl.append(
      el('dt', undefined, t('pg.cannon.vc')), el('dd', undefined, `${num(Math.sqrt(MU_EARTH / r0) / 1000, 3)} ${t('u.kms')}`),
      el('dt', undefined, t('pg.cannon.ve')), el('dd', undefined, `${num(Math.sqrt(2 * MU_EARTH / r0) / 1000, 3)} ${t('u.kms')}`),
    );
    box.append(dl);
    box.append(this.cannonOutcome(), el('p', 'pg-note', t('pg.cannon.note')));
  }

  /** What became of the last shot, in words. */
  private cannonOutcome(): HTMLElement {
    const shot = this.cannonView.latest;
    const out = el('p', 'pg-outcome');
    out.setAttribute('aria-live', 'polite');
    if (!shot) out.textContent = t('pg.cannon.none');
    else {
      out.dataset.outcome = shot.outcome;
      out.textContent = shot.outcome === 'impact'
        ? t('pg.cannon.impact', { range: num((shot.range ?? 0) / 1000), time: span(shot.flightTime ?? 0) })
        : shot.outcome === 'orbit'
          ? t('pg.cannon.orbit', { period: span(shot.period ?? 0), apogee: num((shot.apogeeAlt ?? 0) / 1000) })
          : t('pg.cannon.escape');
    }
    return out;
  }

  /** What the Orbit section will hold next, from the roadmap (S01's list, less what is built). */
  private appendComingNext(box: HTMLElement): void {
    if (this.level === 'watch') return;
    const more = el('details', 'pg-next');
    more.append(el('summary', undefined, t('pg.next')));
    const list = el('ul', 'section-items');
    for (const item of SECTION_PLANS.orbit.phases.flatMap((p) => p.items)) {
      if (BUILT_ITEMS.has(item.id)) continue;
      const li = el('li');
      li.append(el('code', 'section-item-id', item.id), el('span', undefined, t(item.key)));
      list.append(li);
    }
    more.append(list);
    box.append(more);
  }

  /** Watch: the tour's card, over the view. */
  private renderTour(): void {
    const box = this.tour;
    box.replaceChildren();
    box.hidden = this.level !== 'watch';
    if (this.level !== 'watch') return;
    this.live = {};
    const yours = this.tourIndex === -1 && !!this.handoff;
    const sky = this.skyStep();
    const step = sky ?? TOUR[Math.max(0, this.tourIndex)];
    const n = yours ? 0 : this.tourIndex + 1, total = TOUR.length + SKY_TOUR.length;
    box.append(
      el('span', 'eyebrow pg-tour-step', yours ? t(this.fromDesign() ? 'build.sat.orbit.from' : 'handoff.eyebrow')
        : `${t('pg.tour.step', { n, total })}${sky ? ` · ${t('skytour.eyebrow')}` : ''}`),
      el('h2', undefined, yours ? t(this.fromDesign() ? 'build.sat.orbit.tourTitle' : 'pg.tour.yours.title') : t(step.titleKey)),
      el('p', 'pg-tour-text', yours ? t(this.fromDesign() ? 'build.sat.orbit.tourText' : 'pg.tour.yours.text', { label: this.handoff!.label }) : t(step.textKey)),
    );
    if (sky) {
      // M-ORBIT-007: the catalogue not in yet — loading, or why not and Try again (the panel saying so is hidden here)
      const state = this.sky.loadState();
      if (state) { state.style.margin = '12px 0 0'; box.append(state); }
      // P2.5: a real satellite's readouts, and what the step adds
      const now = this.sky.liveNow();
      if (now) {
        const stats = el('div', 'pg-tour-stats');
        const stat = (label: string, value: string): HTMLElement => {
          const s = el('div', 'pg-tour-stat');
          const v = el('strong', undefined, value);
          s.append(el('small', undefined, label), v);
          stats.append(s);
          return v;
        };
        this.live.alt = stat(t('pg.f.altNow'), '');
        this.live.speed = stat(t('pg.f.speedNow'), '');
        stat(t('pg.f.period'), span(now.period));
        box.append(stats);
      }
      if (sky.show) { const extra = this.sky.tourExtra(sky.show); if (extra) box.append(extra); }
    } else if (this.view === 'cannon') box.append(this.cannonOutcome());
    else {
      const stats = el('div', 'pg-tour-stats');
      const stat = (label: string): HTMLElement => {
        const s = el('div', 'pg-tour-stat');
        const v = el('strong');
        s.append(el('small', undefined, label), v);
        stats.append(s);
        return v;
      };
      this.live.alt = stat(t('pg.f.altNow'));
      this.live.speed = stat(t('pg.f.speedNow'));
      // M-ORBIT-003: a live readout, as a burn changes the orbit flown
      this.live.period = stat(t('pg.f.period'));
      box.append(stats);
    }
    const nav = el('div', 'pg-tour-nav');
    const prev = button('watch-btn', `‹ ${t('pg.tour.prev')}`, () => this.stepTour(-1));
    prev.disabled = this.tourIndex <= (this.handoff ? -1 : 0);
    const next = button('watch-btn primary', `${t(yours ? 'pg.tour.start' : 'pg.tour.next')} ›`, () => this.stepTour(1));
    next.disabled = this.tourIndex >= TOUR.length + SKY_TOUR.length - 1;
    nav.append(prev, next, button('watch-btn link', t('pg.tour.try'), () => this.host.go(route('orbit', 'explore'))));
    box.append(nav);
    this.updateLive();
  }

  /** The readouts that move with the satellite, and the clock. */
  private updateLive(): void {
    if (this.mode === 'sky') {
      this.sky.updateLive();
      // the Watch tour's card (P2.5)
      const now = this.level === 'watch' ? this.sky.liveNow() : null;
      if (now && this.live.alt) this.live.alt.textContent = `${num(now.alt / 1000, 0)} ${t('u.km')}`;
      if (now && this.live.speed) this.live.speed.textContent = `${num(now.speed / 1000, 2)} ${t('u.kms')}`;
      const c = this.sky.clock(this.warp);
      this.clock.textContent = c.live ? `● ${t('sky.live')}` : t('sky.notLive');
      this.clock.classList.toggle('live', c.live);
      this.date.textContent = c.time;
      return;
    }
    this.clock.classList.remove('live');
    if (this.view === 'cannon') {
      this.clock.textContent = t('pg.cannon.clock', { time: clockText(this.cannonClock) });
      this.date.textContent = '';
      return;
    }
    const s = this.stateNow(this.time);
    const L = this.live;
    // O04: the look angles and the camera follow the satellite
    if (this.appsBox && this.apps && this.apps.kind !== 'thai') {
      const fresh = this.appsSection();
      if (fresh) { this.appsBox.replaceWith(fresh); this.appsBox = fresh; }
    }
    const p = this.activePlan;
    const nextNote = this.facts.querySelector('.pg-plan-next');
    if (p && nextNote) {
      const next = p.burns.find((b) => b.t > this.time);
      nextNote.textContent = next ? t('mv.next', { time: span(next.t - this.time) }) : p.arrival <= this.time ? t('mv.done') : '';
    }
    if (L.alt) L.alt.textContent = `${num(s.alt / 1000)} ${t('u.km')}`;
    if (L.speed) L.speed.textContent = `${num(Math.hypot(s.v.x, s.v.y, s.v.z) / 1000, 3)} ${t('u.kms')}`;
    if (L.period) L.period.textContent = span(orbitFacts(this.flownAt(this.time).orbit, this.j2).period);
    if (L.nu) L.nu.textContent = `${num(s.nu * RAD, 1)}°`;
    if (L.latlon) L.latlon.textContent = `${num(Math.abs(s.lat * RAD), 2)}° ${s.lat >= 0 ? 'N' : 'S'} · ${num(Math.abs(s.lon * RAD), 2)}° ${s.lon >= 0 ? 'E' : 'W'}`;
    const jd = this.orbit.jd0 + this.time / 86400;
    if (L.ltan) L.ltan.textContent = hhmm(nodeLocalTimeAtFrame(s.raan, jd));
    this.clock.textContent = `T+ ${clockText(this.time)}`;
    const date = new Date((jd - 2440587.5) * 86400e3);
    this.date.textContent = Number.isFinite(date.getTime())
      ? t('pg.utc', { date: date.toLocaleString(getLang(), { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) })
      : '';
  }
}
