/**
 * "Fly it" for a designed satellite (roadmap D06; Phase 4 map §2.6 c, the
 * integration of Phase 4 stage 3): the box the Explore level's satellite
 * designer and the Engineer level's bench both show, which opens the Launch
 * section with the design as the mission's own satellite
 * (src/design/satellite-launch.ts), to the design's own orbit, on the vehicle
 * the student picks. Until one is picked the menu begins with the rocket that
 * really launched the satellite the design starts from, where the app has it,
 * or with its successor (`realRocket`; said under the menu, and so is which
 * rocket stands in where the app has neither, and that another should be chosen
 * where this one cannot fly the satellite or may miss), else with the Launch
 * section's own.
 *
 * Before the button it says, in words, what will fly: the vehicle and its
 * site, the target (a preset's name, or the custom orbit's apsides and
 * plane), the mass; what the satellite's engine does in Launch — its own last
 * stage, none, or none because it is electric (said plainly, map §2.6 c) —
 * whether a set plane waits for its window; and C2's fairing-fit note, an
 * estimate, with the box's diagonal measured (`crossSection: 'box'`). What
 * holds it back is said too: a design the checks refuse, a satellite the
 * spec's checker refuses (a C_D·A/m outside `B_RANGE`), a mission the Launch
 * section would not take as it is.
 *
 * THE LAUNCH SECTION'S VERDICT, BEFORE THE CLICK (task I2, item 1; the
 * stage-3a review's first doubt): the setup panel's light and sentence on
 * the mission it is about to open (`designVerdict`,
 * src/design/satellite-verdict.ts), in the panel's own words and states —
 * a designed NAPA-2 on the default Soyuz-2.1a is "Not flyable as set"
 * before the student flies, not after. When it is, the rockets offered here
 * that the same verdict lets fly it are offered as buttons, those that are
 * ready and, apart from them, those with a caution. The picked
 * vehicle's verdict is worked out once the typing pauses (while the
 * figures are stale the last one is shown faded), and the fleet's a vehicle
 * at a time between frames, each kept, since a marginal mission flies the
 * insertion probe (up to 0.7 s for a GTO). A rocket the student did
 * not choose is not a failure of theirs: until one is picked, a verdict that
 * fails is shown as a neutral "choose a rocket" over those that can fly it,
 * and in red only once none here can. So is one that may miss
 * (`Feasibility.mayMiss`) on a rocket that only stands in. Fly it stays open on a
 * failing verdict, as Launch itself still launches a mission it calls
 * infeasible: seeing it fail is a lesson too.
 *
 * A TURN OF THE PLANE, FLOWN AHEAD (docs/development/plan/S20-P5-satellite.md
 * §7.4): where the site cannot reach the orbit's plane the verdict turns on a
 * flight to the end of the mission, a second or two, which a worker makes
 * (./missions-ahead.ts): the picked rocket's first, then those of the list. The
 * box says that it is under way, then what it came to, in place, so that an open
 * menu stays open. Rockets on which the mission misses are listed last, apart,
 * and one that is picked and misses gets the list as one that fails does.
 *
 * ROCKETS TOO SMALL FOR IT (the same plan, §7.5): the verdict does not ask about the
 * fairing, and GOES-16's list began with a rocket of which the note above it says that
 * the satellite does not fit. Those whose fairing is smaller than the satellite by that
 * note's own estimate stand last, under a line that says so, and where only such rockets
 * can fly it the student is not told to choose another.
 *
 * The thin DOM part: every decision is satellite-launch.ts's and
 * satellite-verdict.ts's.
 */
import { t } from '../../i18n';
import type { VehicleSpec } from '../../types';
import { missionVerdict, type Feasibility } from '../../config/verdict';
import { VEHICLES, vehicleById } from '../../data/vehicles';
import { siteById } from '../../data/sites';
import { B_RANGE } from '../../orbit/ballistic-range';
import type { MissionDocument } from '../../config/mission-file';
import { satelliteDesignProblems } from '../../config/satellite-design';
import {
  LAUNCH_ISP, designLaunch, designMissionDocument, designMissionIssues, designSite, designTargetOrbit, realRocket, type DesignFlight, type DesignLaunch,
} from '../../design/satellite-launch';
import { designCheck, designRockets, rocketGroups, tooSmallFor, type DesignCheck, type DesignRocket } from '../../design/satellite-verdict';
import type { SatelliteDesign } from '../../design/satellite-spec';
import { button, el, hhmm, num } from '../orbit/dom';
import { localized, siteName } from '../names';
import { fairingFitText } from '../fairing-fit';
import { missionAhead, missionsAhead, type MissionAhead } from './missions-ahead';
import { field, select } from './explore-level';
import { ballisticDigits, keepUnits, sayFig, typeset } from './satellite-text';
import { unbroken } from './figures';
import type { SatelliteWorkspace } from './satellite-workspace';

/** The Launch section's mission, as far as "Fly it" reads it: its vehicle (a custom one inline, S02), site and launch time. */
export interface LaunchMissionNow {
  vehicleId: string;
  vehicleSpec?: VehicleSpec;
  siteId: string;
  launchTime: Date;
}

export interface SatelliteFlyHost {
  /** the Launch section's mission now */
  launchMission(): LaunchMissionNow;
  /** hand the mission to the Launch section and open it; false when it could not take it */
  fly(doc: MissionDocument): boolean;
}

/** The Launch section's own vehicle, as its mission names it. */
const ownVehicle = (m: LaunchMissionNow): VehicleSpec => (m.vehicleSpec?.id === m.vehicleId ? m.vehicleSpec : vehicleById(m.vehicleId));

/** What is wrong with the rocket that the student did not pick, where another here does better. */
type Stands = 'cannot' | 'mayMiss';
/** Whether a verdict on another rocket is better than `v`, which fails or may miss; one that is still to be worked out may be. */
const better = (v: Feasibility, other: Feasibility | undefined): boolean => !other || (other.level !== 'fail' && (v.level === 'fail' || !other.mayMiss));

/** A verdict's state in the setup panel's own words (its `VERDICT_LIGHT`, src/ui/panel.ts). */
const LIGHT: Record<Feasibility['level'], string> = { ok: 'setup.light.ok', warn: 'setup.light.warn', fail: 'setup.light.fail' };

/** Kept verdicts, at most this many (a design edited for an hour is many designs). */
const KEPT_VERDICTS = 400;
/** How long a turn of the fleet's search may hold the page, ms, before it waits for the next. */
const SCAN_SLICE_MS = 30;

/** The design's flight on a vehicle, as "Fly it" makes it: the Launch section's own from its site, any other from its first site that reaches the plane (`designSite`). */
function flightOn(vehicle: VehicleSpec, own: VehicleSpec, mission: LaunchMissionNow): DesignFlight {
  return { vehicle, siteId: vehicle === own ? mission.siteId : undefined, from: mission.launchTime };
}

export class SatelliteFly {
  readonly root = el('div', 'bsat-fly');
  private message: string | null = null;
  /** what each verdict worked out is made from, by `verdictKey`, and the mission to fly ahead where it turns on that */
  private readonly checks = new Map<string, DesignCheck & { ahead?: MissionAhead }>();
  /** the verdict last shown, kept on screen (faded) while the typing goes on; `change` when another rocket here may do better, and why */
  private shown: { light: () => HTMLElement; alts: HTMLElement; change: Stands | null } | null = null;
  /** the verdict's light and the note under the menu as they stand on the page, to be changed in place */
  private onPage: { light: HTMLElement | null; real: HTMLElement | null } = { light: null, real: null };
  /** the fleet's search under way: what it was started for, and the box on screen it will fill */
  private scan: { key: string; timer: ReturnType<typeof setTimeout> | null; box: HTMLElement } | null = null;
  private lastRefused = false;

  constructor(private readonly ws: SatelliteWorkspace, private readonly host: SatelliteFlyHost, private readonly prefix: string) {}

  /** The vehicle picked, else the rocket that really launched the satellite where the app has it, else its successor, else the Launch section's own. */
  private flight(): { flight: DesignFlight; own: VehicleSpec; mission: LaunchMissionNow; picked: boolean } {
    const mission = this.host.launchMission();
    const own = ownVehicle(mission);
    const find = (id: string | null | undefined): VehicleSpec | undefined => (id === own.id ? own : VEHICLES.find((v) => v.id === id));
    const picked = find(this.ws.flyVehicle);
    const real = realRocket(this.ws.design);
    return { flight: flightOn(picked ?? find((real?.vehicle ?? real?.successor)?.id) ?? own, own, mission), own, mission, picked: !!picked };
  }

  /** Every vehicle the menu offers, as "Fly it" would fly the design on it: the Launch section's own first, then the fleet. */
  private offered(own: VehicleSpec, mission: LaunchMissionNow): DesignFlight[] {
    return [own, ...VEHICLES.filter((v) => v.id !== own.id)].map((v) => flightOn(v, own, mission));
  }

  /** What a verdict depends on: the vehicle, its site and time, and the design (its name aside). */
  private verdictKey(d: SatelliteDesign, f: DesignFlight): string {
    const vehicle = VEHICLES.includes(f.vehicle) ? f.vehicle.id : JSON.stringify(f.vehicle);
    return `${vehicle}|${f.siteId ?? ''}|${f.from.getTime()}|${JSON.stringify({ ...d, name: '' })}`;
  }

  /** The verdict for this flight, if it has been worked out, with what the mission flown ahead came to, if it has been. */
  private kept(d: SatelliteDesign, f: DesignFlight): Feasibility | undefined {
    const c = this.checks.get(this.verdictKey(d, f));
    return c && missionVerdict(c.ahead ? { ...c.input, ahead: missionsAhead.end(c.ahead) } : c.input);
  }

  /** The verdict for this flight, worked out now if it is not kept (null if the planner or the probe throws, which none is known to). */
  private verdictOf(d: SatelliteDesign, f: DesignFlight): Feasibility | null {
    const key = this.verdictKey(d, f);
    if (!this.checks.has(key)) {
      let c: DesignCheck & { ahead?: MissionAhead };
      try {
        c = designCheck(d, f);
        if (missionVerdict(c.input).ahead) c.ahead = missionAhead(c.cfg);
      } catch { return null; }
      // the oldest goes, not all of them: a list in the making would lose its first rockets and never be done
      if (this.checks.size >= KEPT_VERDICTS) this.checks.delete(this.checks.keys().next().value!);
      this.checks.set(key, c);
    }
    return this.kept(d, f) ?? null;
  }

  /** Have the missions flown ahead whose verdicts wait for it, the picked rocket's first and then the list's in the order it stands in; in place of those asked for before. */
  private flyAhead(d: SatelliteDesign, flight: DesignFlight, others: DesignFlight[]): void {
    const { caution, tooSmall } = rocketGroups(this.rockets(d, others.filter((f) => this.waits(d, f))));
    const missions = [flight, ...[...caution, ...tooSmall].map((r) => r.flight)].flatMap((f) => this.checks.get(this.verdictKey(d, f))?.ahead ?? []);
    missionsAhead.want(this, missions, () => { if (this.onPage.light?.isConnected) this.repaint(d); });
  }

  /** Of these flights, whose verdicts are kept, the rockets that can fly it. */
  private rockets(d: SatelliteDesign, others: DesignFlight[]): DesignRocket[] {
    return designRockets(d, others, (dd, f) => this.kept(dd, f)!);
  }

  /** Whether one of these rockets does better than `v`, which fails or may miss, or may yet, and is not too small for the satellite: then another is to be chosen. */
  private betterWithRoom(d: SatelliteDesign, v: Feasibility, others: DesignFlight[]): boolean {
    const small = tooSmallFor(d);
    return others.some((f) => better(v, this.kept(d, f)) && !small(f));
  }

  /** The mission flown ahead for this flight is on its way: its verdict is still to change. */
  private waits(d: SatelliteDesign, f: DesignFlight): boolean {
    const m = this.checks.get(this.verdictKey(d, f))?.ahead;
    return !!m && missionsAhead.end(m) === undefined;
  }

  /**
   * Draw the box for the design on screen; `refused` when the design's
   * checker refuses it. The design on screen is checked here as well: while
   * the student types, the workspace's verdict is still the last design's
   * (its figures wait for the typing to pause), and a box emptied on the way
   * to a new number is a NaN no spec is made from (`dragArea` throws on it).
   */
  render(refused: boolean): void {
    const d = this.ws.design;
    refused ||= satelliteDesignProblems(d).length > 0;
    this.lastRefused = refused;
    const { flight, own, mission, picked } = this.flight();
    const parts: HTMLElement[] = [el('h3', 'bx-h3', t('build.ex.fly.title'))];

    // the vehicle: the Launch section's own first (a custom or historical one is only offered as that), then the fleet
    const options = [{ value: own.id, label: t('build.sat.fly.current', { name: own.name }) },
      ...VEHICLES.filter((v) => v.id !== own.id).map((v) => ({ value: v.id, label: `${v.name} (${v.country})` }))];
    const pick = select(`${this.prefix}flyVehicle`, options, flight.vehicle.id, (id) => {
      this.ws.flyVehicle = id;
      this.message = null;
      this.render(refused);
    });
    parts.push(field(t('build.sat.fly.vehicle'), pick, 'bx-field bsat-fly-vehicle'));
    const under = parts.length;

    let launch: DesignLaunch | null = null;
    let cannot = refused;
    if (refused) parts.push(this.note(t('build.sat.fly.blocked'), 'warn'));
    else {
      launch = designLaunch(d);
      const siteId = designSite(d, flight);
      parts.push(this.note(t('build.sat.fly.lead', {
        vehicle: flight.vehicle.name, site: siteName(siteById(siteId)), orbit: this.targetText(d),
        mass: sayFig({ value: launch.spec.mass, unit: 'kg' }),
      })));
      parts.push(this.note(this.engineText(d, launch), launch.engine === 'electric' ? 'warn' : ''));
      if (designTargetOrbit(d).orbit.raanMode !== 'free') parts.push(this.note(t('build.sat.fly.window'), 'small'));
      // C2's fairing-fit note, an estimate, measured across the box's diagonal
      const fit = fairingFitText(flight.vehicle, launch.spec);
      const fitNote = this.note(fit.text, fit.warn ? 'warn' : '');
      fitNote.dataset.fairingFit = fit.verdict;
      parts.push(fitNote);
      if (fit.verdict !== 'noFairing' && fit.verdict !== 'noSize') {
        const { width, depth } = d.bus.size;
        parts.push(this.note(t('build.sat.fly.diagonal', { w: num(width, width < 1 ? 2 : 1), d: num(depth, depth < 1 ? 2 : 1), u: t('u.m') }), 'small'));
      }
      if (launch.problems.length) {
        cannot = true;
        const ballistic = launch.problems.some((p) => p.path === 'area');
        const b = (launch.spec.cd! * launch.spec.area!) / launch.spec.mass;
        const text = ballistic
          ? t('build.sat.fly.ballistic', { lo: num(B_RANGE[0], 4), hi: num(B_RANGE[1]), b: num(b, ballisticDigits(b)), u: t('u.m2kg') })
          : t('build.sat.fly.refused');
        parts.push(this.note(text, 'warn'));
      } else {
        const issues = designMissionIssues(d, flight);
        if (issues.length) {
          cannot = true;
          parts.push(this.note(t('build.sat.fly.issues'), 'warn'));
        }
      }
      if (!cannot) {
        parts.push(...this.verdictBox(d, flight, own, mission, picked));
        parts.push(this.note(t('build.sat.fly.after'), 'small'));
      }
    }
    // under the menu, now that the verdict below is known
    this.onPage.real = this.realNote(d, flight, own, cannot);
    if (this.onPage.real) parts.splice(under, 0, this.onPage.real);
    if (cannot) this.stopScan();
    const go = button('watch-btn primary bx-fly-btn', `${t('build.ex.fly')} ›`, () => this.fly());
    go.dataset.k = `${this.prefix}fly`;
    go.disabled = cannot;
    parts.push(go);
    if (this.message) {
      const p = el('p', 'bx-note bx-msg-error', this.message);
      p.setAttribute('role', 'status');
      parts.push(p);
    }
    this.keepingFocus(() => this.root.replaceChildren(...parts));
  }

  /** A redraw replaces the menu or the list: the keyboard stays where it was. */
  private keepingFocus(draw: () => void): void {
    const active = document.activeElement as HTMLElement | null;
    const key = active && this.root.contains(active) ? active.dataset.k : undefined;
    draw();
    if (key && !this.root.contains(document.activeElement)) this.root.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`)?.focus();
  }

  /** Which rocket launched the real satellite, and which is chosen for it here; where the one that stands in cannot fly it, or may miss, that too. */
  private realNote(d: SatelliteDesign, flight: DesignFlight, own: VehicleSpec, cannot: boolean): HTMLElement | null {
    const real = realRocket(d);
    if (!real) return null;
    const values = { name: real.name, vehicle: (real.vehicle ?? real.successor ?? own).name };
    const change = !cannot && flight.vehicle === own ? this.shown?.change : null;
    return this.note(t(real.vehicle ? (real.name === real.vehicle.name ? 'build.sat.fly.real.same' : 'build.sat.fly.real.first')
      : real.successor ? 'build.sat.fly.real.successor'
        : change === 'cannot' ? 'build.sat.fly.real.cannot' : change === 'mayMiss' ? 'build.sat.fly.real.mayMiss' : 'build.sat.fly.real.none', values), 'small');
  }

  /** A mission flown ahead is in, or the search has found no rocket to change to: the verdict, the rockets under it and the note over it are drawn again where they stand, and the rest of the box is left alone. */
  private repaint(d: SatelliteDesign): void {
    const { light, real } = this.onPage, alts = this.shown?.alts, { flight, own, mission, picked } = this.flight();
    if (!light || !alts) return;
    this.keepingFocus(() => {
      const [newLight, newAlts] = this.verdictBox(d, flight, own, mission, picked);
      if (!newLight) return;
      light.replaceWith(newLight);
      alts.replaceWith(newAlts);
      const note = real && this.realNote(d, flight, own, false);
      if (real && note) { real.replaceWith(note); this.onPage.real = note; }
    });
  }

  /**
   * The setup panel's light and sentence for the mission (`designVerdict`),
   * and when it fails, the rockets offered here that the same verdict lets
   * fly it. Before the student has `picked` a rocket a failing one is put as
   * a choice to make, unless no rocket here that is large enough can; so is
   * the Launch section's own where it only stands in and may miss, unless none
   * here that is large enough does better.
   * Worked out only once the figures are the design on screen's; until then
   * the last stays, faded.
   */
  private verdictBox(d: SatelliteDesign, flight: DesignFlight, own: VehicleSpec, mission: LaunchMissionNow, picked: boolean): HTMLElement[] {
    const stale = this.ws.worked().stale;
    const v = stale ? this.kept(d, flight) ?? null : this.verdictOf(d, flight);
    if (!v) {
      this.stopScan();
      this.onPage.light = null;
      if (!this.shown) return [];
      // the last one, faded, until the typing pauses
      const last = this.shown.light();
      last.classList.add('stale');
      this.shown.alts.classList.add('stale');
      return [last, this.shown.alts];
    }
    const alts = el('div', 'bsat-fly-alts');
    const real = realRocket(d), standsIn = !picked && flight.vehicle === own && (real?.vehicle ?? real?.successor)?.id !== own.id;
    let change: Stands | null = null, others: DesignFlight[] = [];
    if (v.level === 'fail' || v.ahead === 'misses' || (v.mayMiss && standsIn)) {
      others = this.offered(own, mission).filter((f) => f.vehicle.id !== flight.vehicle.id);
      if ((v.level === 'fail' || standsIn) && this.betterWithRoom(d, v, others)) change = v.level === 'fail' ? 'cannot' : 'mayMiss';
      if (v.level === 'fail' || v.ahead === 'misses' || others.some((f) => better(v, this.kept(d, f)))) this.paintAlts(alts, d, others);
      if (others.some((f) => !this.kept(d, f))) this.startScan(d, flight, others, alts, change ? v : null);
      else this.stopScan();
    } else this.stopScan();
    // once every rocket of the list has its verdict, the missions of those with a caution are flown ahead too
    this.flyAhead(d, flight, this.scan ? [] : others);
    const light = (): HTMLElement => (change && !picked ? this.choice(flight.vehicle, change) : this.light(this.kept(d, flight) ?? v, this.waits(d, flight)));
    this.shown = { light, alts, change };
    this.onPage.light = light();
    return [this.onPage.light, alts];
  }

  /** In place of the verdict on a rocket the student did not pick, which cannot fly the satellite or may miss: choose another. */
  private choice(vehicle: VehicleSpec, why: Stands): HTMLElement {
    const note = el('p', 'status-note choose bsat-fly-verdict');
    note.dataset.verdict = 'choose';
    const body = el('span', 'status-body');
    body.append(el('strong', 'status-title', t('build.sat.fly.choose')), el('span', 'status-text', keepUnits(t(why === 'cannot' ? 'build.sat.fly.choose.text' : 'build.sat.fly.choose.mayMiss', { vehicle: vehicle.name }))));
    note.append(el('span', 'status-dot'), body);
    return note;
  }

  /** The verdict as the setup panel shows it: its light, its state's words and its sentence, and that the mission is being flown ahead where it is. */
  private light(v: Feasibility, waits: boolean): HTMLElement {
    const note = el('p', `status-note ${v.level} bsat-fly-verdict`);
    note.dataset.verdict = v.level;
    note.dataset.cause = v.cause;
    if (v.ahead) note.dataset.ahead = v.ahead;
    const body = el('span', 'status-body');
    const text = `${v.text}${waits ? ` ${t('setup.verdict.flying')}` : ''}${v.standardMisses ? ` ${t('build.sat.fly.ownAscent')}` : ''}`;
    body.append(el('strong', 'status-title', t('build.sat.fly.verdict', { state: t(LIGHT[v.level]) })), el('span', 'status-text', keepUnits(text)));
    note.append(el('span', 'status-dot'), body);
    return note;
  }

  /** The rockets that are ready to fly it, those with a caution, those on which the mission flown ahead misses and those too small for it, once each offered one's verdict is kept; until then, that they are being looked for. */
  private paintAlts(box: HTMLElement, d: SatelliteDesign, others: DesignFlight[]): void {
    box.classList.remove('stale');
    if (others.some((f) => !this.kept(d, f))) {
      const p = this.note(t('build.sat.fly.alts.looking'), 'small');
      p.setAttribute('role', 'status');
      box.replaceChildren(p);
      return;
    }
    const can = this.rockets(d, others);
    if (!can.length) {
      box.replaceChildren(this.note(t('build.sat.fly.alts.none'), 'small'));
      return;
    }
    const { ready, caution, misses, tooSmall } = rocketGroups(can);
    const turns = can.filter((r) => r.verdict.ahead), waiting = turns.filter((r) => this.waits(d, r.flight)).length;
    const parts: HTMLElement[] = [];
    if (ready.length) parts.push(this.note(t('build.sat.fly.alts.lead'), 'small'), this.altRow(ready));
    // "no rocket here is ready" would be untrue over one that is too small and marked ready
    const noneReady = tooSmall.some((r) => r.verdict.level === 'ok') ? 'build.sat.fly.alts.cautionRoom' : 'build.sat.fly.alts.cautionOnly';
    if (caution.length) parts.push(this.note(t(ready.length ? 'build.sat.fly.alts.caution' : noneReady), 'small'), this.altRow(caution));
    if (misses.length) parts.push(this.note(t('build.sat.fly.alts.misses'), 'small'), this.altRow(misses));
    if (tooSmall.length) parts.push(this.note(t(tooSmall.length < can.length ? 'build.sat.fly.alts.tooSmall' : 'build.sat.fly.alts.tooSmallAll'), 'small'), this.altRow(tooSmall));
    if (waiting) parts.push(this.note(t('build.sat.fly.alts.flying', { n: turns.length - waiting, total: turns.length }), 'small'));
    box.replaceChildren(...parts);
  }

  /** A button for each of these rockets, which picks it. */
  private altRow(rockets: DesignRocket[]): HTMLElement {
    const row = el('div', 'bsat-fly-alt-row');
    for (const r of rockets) {
      const id = r.flight.vehicle.id;
      const b = button(`watch-btn bsat-fly-alt ${r.verdict.level}`, r.flight.vehicle.name, () => {
        this.ws.flyVehicle = id;
        this.message = null;
        this.render(this.lastRefused);
        this.root.querySelector<HTMLElement>(`[data-k="${this.prefix}flyVehicle"]`)?.focus();
      });
      b.dataset.k = `${this.prefix}flyOn:${id}`;
      b.dataset.verdict = r.verdict.level;
      if (r.verdict.ahead) b.dataset.ahead = r.verdict.ahead;
      b.title = r.verdict.text;
      b.setAttribute('aria-label', t('build.sat.fly.alts.pick', { name: r.flight.vehicle.name, state: t(r.verdict.ahead === 'misses' ? 'build.sat.fly.alts.missed' : LIGHT[r.verdict.level]) }));
      b.prepend(el('span', 'status-dot'));
      row.append(b);
    }
    return row;
  }

  /**
   * Work the offered vehicles' verdicts out a few at a time between frames,
   * then say which can fly it. A search already under way for the same
   * design and vehicle goes on, and fills the box now on screen. Where the
   * student was told to change the rocket for `verdict` and there is none to
   * change to (`betterWithRoom`), what the box says of it is drawn again, and
   * the menu is left alone: the student may have it open.
   */
  private startScan(d: SatelliteDesign, flight: DesignFlight, others: DesignFlight[], box: HTMLElement, verdict: Feasibility | null): void {
    const key = this.verdictKey(d, flight);
    if (this.scan?.key === key) { this.scan.box = box; return; }
    this.stopScan();
    const todo = others.filter((f) => !this.kept(d, f));
    const scan: NonNullable<SatelliteFly['scan']> = { key, timer: null, box };
    this.scan = scan;
    const step = (): void => {
      if (this.scan !== scan) return;
      const until = performance.now() + SCAN_SLICE_MS;
      while (todo.length && performance.now() < until) this.verdictOf(d, todo.shift()!);
      if (todo.length) { scan.timer = setTimeout(step, 0); return; }
      this.scan = null;
      if (verdict && !this.betterWithRoom(d, verdict, others)) { this.repaint(d); return; }
      this.paintAlts(scan.box, d, others);
      this.flyAhead(d, flight, others);
    };
    scan.timer = setTimeout(step, 0);
  }

  /** Neither the search nor a mission flown ahead is waited for any more. */
  private stopScan(): void {
    if (this.scan?.timer != null) clearTimeout(this.scan.timer);
    this.scan = null;
    missionsAhead.want(this, []);
  }

  private note(text: string, cls = ''): HTMLParagraphElement {
    // W: each figure with its unit, and a rocket's name whole ("Falcon 9 Block 5"), on a phone
    const p = el('p', `bx-note${cls ? ` ${cls}` : ''}`);
    p.append(typeset(text));
    return p;
  }

  /** "the Sun-synchronous (600 km) preset", or "a custom orbit, 520 × 540 km, sun-synchronous, ascending node at 22:30". */
  private targetText(d: SatelliteDesign): string {
    const { orbitId, orbit } = designTargetOrbit(d);
    if (orbitId !== 'custom') return t('build.sat.fly.preset', { name: localized(`orbit.${orbit.id}.name`, orbit.name) });
    const km = (m: number): string => num(m / 1000);
    const plane = orbit.raanMode === 'ltan' ? t('build.sat.fly.planeSso', { time: hhmm(orbit.ltan!) })
      : orbit.inclination === 'sso' ? t('build.sat.fly.planeSsoFree')
        : orbit.raanMode === 'fixed' ? t('build.sat.fly.planeNode', { i: num(orbit.inclination as number, 2), raan: num(orbit.raan!, 1) })
          : t('build.sat.fly.planeFree', { i: num(orbit.inclination as number, 2) });
    // the apsides on one line, however narrow the page
    return t('build.sat.fly.custom', { size: unbroken(`${km(orbit.perigee)} × ${km(orbit.apogee)} ${t('u.km')}`), plane });
  }

  private engineText(d: SatelliteDesign, launch: DesignLaunch): string {
    const p = d.propulsion;
    switch (launch.engine) {
      case 'own': return t('build.sat.fly.engineOwn', { thrust: `${num(p!.thrust, p!.thrust < 10 ? 2 : 0)} ${t('u.N')}`, isp: `${num(p!.isp)} ${t('u.s')}` });
      case 'electric': return t('build.sat.fly.engineElectric', { isp: `${num(p!.isp)} ${t('u.s')}`, max: `${num(LAUNCH_ISP[1])} ${t('u.s')}` });
      case 'empty': return t('build.sat.fly.engineEmpty');
      case 'none': return t('build.sat.fly.engineNone');
    }
  }

  private fly(): void {
    this.stopScan();
    const { flight } = this.flight();
    const doc = designMissionDocument(this.ws.design, flight);
    if (!this.host.fly(doc)) {
      this.message = t('build.ex.fly.failed');
      this.render(false);
    } else this.message = null;
  }
}
