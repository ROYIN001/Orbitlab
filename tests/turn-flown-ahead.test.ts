/**
 * A turn of the plane, flown to its end before it is spoken of, on the page and
 * in the Launch panel. Written from docs/development/plan/S20-P5-satellite.md
 * §7.4 alone, by another author than the rule's: tests/verdict-ahead.test.ts
 * holds its parts one by one, this file the two boxes that a student reads.
 *
 * CRITERIA:
 * - T1 and T2 on flights to other orbits than the geostationary one, and on the
 *   two ends that no orbit shows: the node alone, and a flight that is not over
 *   after 110 hours. Each mission goes through the Launch panel's own code, and
 *   is then flown as Launch flies it. The outcomes were read from such flights
 *   (the reader's 343 missions of 2027-01-01) before the sentences were.
 * - WHEN (rule 1) the panel has a mission flown: a plane that the site cannot
 *   reach, no refusal, no fault armed, no flight on screen; else nothing.
 * - WHAT (rules 1 and 4): a point mass, on the mission's own ascent where it has
 *   one, and the sentence names the ascent and the model it speaks for.
 * - THE PAGE (rules 2, 3 and 6, T5) asks for one flight at a time, in the order
 *   of its list, each once; those on which the satellite misses end up after
 *   those on which it arrives, under a line of their own; a rocket picked there
 *   says by how much, keeps the list, and the Launch panel has the same words with
 *   no further flight. Since §7.5 those whose fairing is smaller than the satellite
 *   stand last, whatever it does on them: three of GOES-16's ten.
 * - A list in the making survives the page's limit on verdicts kept.
 * - THE PANEL, added when this file was read (2027-01-01): the keyboard stays on
 *   the button above Launch as a result comes in, and no check flight is flown
 *   for a mission that is refused without one, as on the page.
 *
 * The browser's part is played by the few lines of elements below and by a
 * worker that answers when it is told to.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flyMissionAhead, missionToFlyAhead, type MissionEnd } from '../src/config/mission-ahead';
import { parseMissionDocument } from '../src/config/mission-file';
import { missionSatellite } from '../src/data/satellites';
import { siteById } from '../src/data/sites';
import { VEHICLES, missionVehicle, openTopVehicle, vehicleById } from '../src/data/vehicles';
import { designFromTemplate, withSso, withValue } from '../src/design/satellite-model';
import { designMissionDocument } from '../src/design/satellite-launch';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { defaultMissionState } from '../src/lessons/config';
import { probeForVerdict } from '../src/physics/autotune';
import { LONGEST_MISSION, planMission } from '../src/physics/mission';
import { Simulation } from '../src/physics/simulation';
import type { AheadReply, AheadRequest } from '../src/ui/build/readiness-job';
import { SatelliteFly } from '../src/ui/build/satellite-fly';
import { SetupPanel } from '../src/ui/panel';

const FROM = new Date(Date.UTC(2026, 9, 1, 12));
const DEG = 180 / Math.PI;
const plain = (s: string): string => s.replace(/\u2060/g, '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();

/** As much of an element as the two boxes use. */
class Node {
  className = ''; value = ''; id = ''; type = ''; title = ''; disabled = false; hidden = false;
  readonly dataset: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  readonly kids: (Node | string)[] = [];
  parent: Node | null = null;
  private readonly on: Record<string, (() => void)[]> = {};
  constructor(readonly tag: string) {}
  get classList() { const has = (): string[] => this.className.split(' ').filter(Boolean); return { contains: (c: string) => has().includes(c), add: (c: string) => { if (!has().includes(c)) this.className += ` ${c}`; }, remove: (c: string) => { this.className = has().filter((x) => x !== c).join(' '); } }; }
  get textContent(): string { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); }
  set textContent(text: string) { this.replaceChildren(text); }
  get isConnected(): boolean { return this.tag === 'body' || !!this.parent?.isConnected; }
  setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  addEventListener(what: string, run: () => void): void { (this.on[what] ??= []).push(run); }
  fire(what: string): void { for (const run of this.on[what] ?? []) run(); }
  focus(): void { /* nowhere to go */ }
  contains(n: Node | null): boolean { for (let at = n; at; at = at.parent) if (at === this) return true; return false; }
  private put(at: number, nodes: (Node | string)[]): void {
    for (const n of nodes.flatMap((x) => (x instanceof Node && x.tag === '#fragment' ? x.kids.splice(0) : [x]))) {
      if (n instanceof Node) { n.remove(); n.parent = this; }
      this.kids.splice(at++, 0, n);
    }
  }
  append(...nodes: (Node | string)[]): void { this.put(this.kids.length, nodes); }
  prepend(...nodes: (Node | string)[]): void { this.put(0, nodes); }
  remove(): void { if (this.parent) { this.parent.kids.splice(this.parent.kids.indexOf(this), 1); this.parent = null; } }
  replaceChildren(...nodes: (Node | string)[]): void { for (const k of this.kids.splice(0)) if (k instanceof Node) k.parent = null; this.append(...nodes); }
  replaceWith(n: Node): void { const p = this.parent!, at = p.kids.indexOf(this); this.remove(); p.put(at, [n]); }
  all(): Node[] { return this.kids.flatMap((k) => (k instanceof Node ? [k, ...k.all()] : [])); }
  /** `.class`, `[data-k="…"]` and a tag */
  querySelectorAll(sel: string): Node[] {
    const cls = /^\.([\w-]+)$/.exec(sel)?.[1], key = /^\[data-k="(.+)"\]$/.exec(sel)?.[1];
    return this.all().filter((n) => (cls ? n.classList.contains(cls) : key ? n.dataset.k === key : n.tag === sel));
  }
  querySelector(sel: string): Node | null { return this.querySelectorAll(sel)[0] ?? null; }
}

/** The one worker of the page and the panel: what it was asked, and its answer when the test gives one. */
const asked: AheadRequest[] = [];
let worker: { onmessage: (e: { data: AheadReply }) => void } | null = null;
const answer = (end: (r: AheadRequest) => MissionEnd): void => { const r = asked.at(-1)!; worker!.onmessage({ data: structuredClone({ id: r.id, type: 'ahead' as const, end: end(r) }) }); };
const flies = (r: AheadRequest): MissionEnd => flyMissionAhead(structuredClone(r.ahead));

const body = new Node('body');
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('Worker', class { onmessage!: (e: { data: AheadReply }) => void; constructor() { worker = this; } postMessage(r: AheadRequest): void { asked.push(r); } terminate(): void { /* kept */ } });
  vi.stubGlobal('document', { createElement: (tag: string) => new Node(tag), createDocumentFragment: () => new Node('#fragment'), activeElement: null, body });
});
afterAll(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
// no box is left from the test before, and nothing that it wanted flown
beforeEach(() => {
  body.replaceChildren();
  for (let n = 0; asked.length > n;) { n = asked.length; answer(() => ({ arrives: true, over: true, orbit: null, misses: [], nodeOff: 0 })); }
  asked.length = 0;
});

const design = (id: string, over: Record<string, number> = {}): SatelliteDesign =>
  Object.entries(over).reduce((d, [path, value]) => withValue(d, path, value), designFromTemplate(id, `s-${id}`, id));
/** The same satellite to a plane of its own choosing, deg. */
const inclined = (d: SatelliteDesign, deg: number): SatelliteDesign => withValue(withSso(d, false), 'orbit.inclination', deg);

type State = ReturnType<typeof defaultMissionState>;
/** The Launch panel with the mission that "Fly it" hands over, `set` on it: its own code, and the element its sentence goes to. */
function launch(d: SatelliteDesign, vehicle: string, set: (s: State) => void = () => undefined) {
  const { state, issues } = parseMissionDocument(JSON.parse(JSON.stringify(designMissionDocument(d, { vehicle: vehicleById(vehicle), from: FROM }))), defaultMissionState());
  expect(issues).toEqual([]);
  set(state);
  const note = new Node('p'), text = new Node('span'), title = new Node('strong');
  text.className = 'status-text'; title.className = 'status-title'; note.append(title, text); body.append(note);
  const panel = Object.assign(Object.create(SetupPanel.prototype), { state, inputIssues: new Map(), siteReassigned: false, noteEl: note, running: false }) as unknown as
    Pick<SetupPanel, 'getConfig' | 'feasibility'> & { planCache: unknown; probeCache: unknown; running: boolean; refreshInsertionProbe(): void; updateVerdict(): void; designEl: unknown; flownAsIs: string; missionSignature(): string };
  panel.planCache = planMission(panel.getConfig(), siteById(state.siteId), openTopVehicle(missionVehicle(state), missionSatellite(state), state));
  panel.refreshInsertionProbe();
  return { panel, says: () => plain(text.textContent), settle: () => { panel.updateVerdict(); vi.runAllTimers(); } };
}
const CAN_MISS = 'A flight that turns its plane like this can miss its orbit.', UNDER_WAY = 'The app is now test-flying this mission to see whether it arrives…';

describe('what the caution says is what the flight does', () => {
  for (const [what, d, vehicle, outcome, set] of [
    ['THEOS-2 to 10°, out of the reach of Cape Canaveral', inclined(design('gistda-theos2'), 10), 'falcon9', 'arrives'],
    ['Galileo to 15°', inclined(design('galileo'), 15), 'atlasv551', 'arrives'],
    ['SMAP to 6.5° with 1 N', inclined(design('smap', { 'bus.dryMass': 476.4, 'propulsion.thrust': 1 }), 6.5), 'starship', 'orbit'],
    ['Thaicom 8 to 20,000 × 35,786 km over the equator, where the height is right and the plane is not', design('thaicom8', { 'orbit.perigee': 20_000e3 }), 'falcon9', 'orbit'],
    ['GOES-16 to 3° with its node asked for, where the plane alone is another', design('goes16', { 'orbit.inclination': 3 }), 'longmarch5', 'node', (s: State) => { s.orbit.raanMode = 'fixed'; s.orbit.raan = 120; }],
    ['Thaicom 8, heavier and with 20 N, still on its way after 110 hours', design('thaicom8', { 'bus.dryMass': 1779.5, 'propulsion.thrust': 20 }), 'angaraa5', 'unfinished'],
  ] as [string, SatelliteDesign, string, 'arrives' | 'orbit' | 'node' | 'unfinished', ((s: State) => void)?][]) {
    it(`${what}: ${outcome}`, () => {
      const { panel, says, settle } = launch(d, vehicle, set);
      settle();
      const before = panel.feasibility(), said = says();
      expect(before).toMatchObject({ level: 'warn', cause: 'inclination' });
      expect(said).toContain('can miss');
      expect(said).toContain(UNDER_WAY);
      expect(said).not.toMatch(/test-flown/);
      expect(asked).toHaveLength(1);
      answer(flies);
      expect(panel.feasibility()).toMatchObject({ level: 'warn', cause: 'inclination' });

      const sim = new Simulation(panel.getConfig());
      while (!sim.done && sim.state.t < LONGEST_MISSION) sim.step(sim.suggestedDt());
      const end = sim.events.find((e) => e.key === 'evt.targetOrbit' || e.key === 'evt.offTargetOrbit'), p = end?.params as Record<string, number> | undefined;
      expect(end?.key ?? 'none').toBe({ arrives: 'evt.targetOrbit', orbit: 'evt.offTargetOrbit', node: 'evt.offTargetOrbit', unfinished: 'none' }[outcome]);
      expect(sim.done).toBe(outcome !== 'unfinished');
      const el = sim.state.elements, km = (m: number): string => Math.round(m / 1000).toLocaleString('en');
      const at = `at ${km(p?.peJudgedM ?? el.periapsisAlt)} × ${km(p?.apJudgedM ?? el.apoapsisAlt)} km, inclined ${((p?.incJudgedRad ?? el.i) * DEG).toFixed(1)}°`;
      expect(says()).not.toMatch(/can miss|now test-flying/);
      if (outcome === 'arrives') expect(says()).toMatch(/: it arrives\.$/);
      if (outcome === 'orbit') expect(says()).toContain(`it misses. It ends ${at}; the mission’s orbit is`);
      if (outcome === 'unfinished') expect(says()).toContain(`after 110 hours it has not arrived. It is then ${at}; the mission’s orbit is`);
      // the node is said of the node: in an orbit inclined 3° it may be far off and the plane barely
      if (outcome === 'node') expect(says()).toContain(`its ascending node is ${Math.abs((((p!.raanJudgedRad - sim.plan.target.raan!) * DEG + 540) % 360) - 180).toFixed(1)}° to one side`);
    }, 60_000);
  }
});

describe('the Launch panel has flown ahead', () => {
  it('nothing where the plane is in reach, the mission is refused, a fault is armed or a flight is on screen', () => {
    for (const [what, l] of [
      ['in reach', launch(design('galileo'), 'soyuz21b')], ['refused', launch(design('goes16'), 'h3')],
      ['a fault', launch(design('goes16'), 'ariane64', (s) => { s.failure.mode = 'engineOut'; })],
    ] as const) {
      l.settle();
      expect(asked, what).toHaveLength(0);
      expect(l.says(), what).not.toMatch(/test-fl/);
      if (what === 'a fault') expect(l.says()).toContain(CAN_MISS);
    }
    const l = launch(design('goes16'), 'ariane64');
    l.panel.running = true;
    l.settle();
    expect([asked.length, l.says().includes(UNDER_WAY)]).toEqual([0, false]);
    l.panel.running = false;
    l.settle();
    expect([asked.length, l.says().includes(UNDER_WAY)]).toEqual([1, true]);
    answer(() => ({ arrives: true, over: true, orbit: { perigee: 35_715e3, apogee: 35_717e3, inclination: 0 }, misses: [], nodeOff: 0 }));
    // the same mission again costs nothing
    l.settle();
    expect(asked).toHaveLength(1);
  });

  it('the mission as it is set: on its own ascent where it has one, and as a point mass where it is a rigid body, and says which', () => {
    const arrives = (): MissionEnd => ({ arrives: true, over: true, orbit: { perigee: 35_715e3, apogee: 35_717e3, inclination: 0 }, misses: [], nodeOff: 0 });
    const own = launch(design('thaicom8'), 'falcon9'), by = launch(design('thaicom8'), 'falcon9', (s) => { s.guidanceOverrides = { kickAngle: 2.5 }; });
    own.settle();
    const standard = asked.at(-1)!.ahead.guidance!.kickAngle;
    answer(arrives);
    expect(own.says()).toContain('on the rocket’s standard ascent: it arrives.');
    by.settle();
    expect(asked.at(-1)!.ahead.guidance!.kickAngle).toBe(2.5);
    expect(standard).not.toBe(2.5);
    answer(arrives);
    expect(by.says()).toContain('The app has test-flown this mission: it arrives.');
    const rigid = launch(design('goes16'), 'vulcan', (s) => { s.dynamics = { ...s.dynamics!, model: 'sixDof' }; });
    rigid.settle();
    expect(asked.at(-1)!.ahead.dynamics!.model).toBe('pointMass');
    answer(arrives);
    expect(rigid.says()).toContain('as a point mass: it arrives.');
  }, 30_000);
});

describe('the Launch panel', () => {
  it('keeps the keyboard on the button above Launch when the result comes in', () => {
    const l = launch(design('thaicom8', { 'bus.dryMass': 1272 }), 'falcon9'), box = new Node('div'), page = document as unknown as { activeElement: Node | null };
    body.append(box);
    l.panel.designEl = box;
    // the standard ascent was asked for, so the search is offered by a button
    l.panel.flownAsIs = l.panel.missionSignature();
    l.settle();
    const focus = vi.spyOn(Node.prototype, 'focus').mockImplementation(function (this: Node) { page.activeElement = this; });
    try {
      const before = box.querySelector('.design-find')!;
      before.focus();
      answer(() => ({ arrives: false, over: true, orbit: { perigee: 31_070e3, apogee: 35_684e3, inclination: 15.6 / DEG }, misses: ['perigee', 'inclination'], nodeOff: 0 }));
      expect(l.says()).toContain('it misses');
      const now = box.querySelector('.design-find')!;
      expect(now, 'the box is drawn anew').not.toBe(before);
      expect(page.activeElement).toBe(now);
      // and takes it from nowhere else
      const elsewhere = new Node('button');
      elsewhere.focus();
      l.settle();
      expect(page.activeElement).toBe(elsewhere);
    } finally { focus.mockRestore(); page.activeElement = null; }
  }, 30_000);

  it('flies no check flight for a mission that is refused without one, and says what it says with it', () => {
    for (const [id, vehicle, cause] of [
      ['rtaf-napa2', 'angaraa5leo', 'noRestart'], ['rtaf-napa2', 'protonm', 'corridor'], ['thaicom8', 'soyuz21a', 'noRating'],
      ['sentinel2', 'electron', 'overCapacity'], ['galileo', 'soyuz21a', 'burnBudget'],
    ] as const) {
      const { panel } = launch(design(id), vehicle), where = `${id} on ${vehicle}`, without = panel.feasibility();
      expect(panel.probeCache, where).toBeNull();
      expect(without, where).toMatchObject({ level: 'fail', cause });
      panel.probeCache = probeForVerdict(panel.getConfig());
      expect(panel.feasibility(), where).toEqual(without);
    }
    // one that is flown, for it is refused only for what the flight shows
    const { panel } = launch(design('gistda-theos2'), 'soyuz21a');
    expect(panel.probeCache).not.toBeNull();
    expect(panel.feasibility()).toMatchObject({ level: 'fail', cause: 'weakEngine' });
  }, 60_000);
});

/** "Fly it" on the page, with the Launch section as it opens, or with the rocket `inLaunch` chosen there. */
function page(d: SatelliteDesign, flyVehicle: string | null = null, inLaunch?: string) {
  const launchNow = { ...defaultMissionState(), ...(inLaunch && { vehicleId: inLaunch, siteId: vehicleById(inLaunch).sites[0] }), launchTime: FROM }, ws = { design: d, flyVehicle, worked: () => ({ stale: false }) };
  const fly = new SatelliteFly(ws as never, { launchMission: () => launchNow, fly: () => true }, 'sx:'), root = fly.root as unknown as Node;
  body.append(root);
  const keyed = (n: Node): string | undefined => /^sx:flyOn:(.+)$/.exec(n.dataset.k ?? '')?.[1];
  return {
    fly, ws, says: () => plain(root.querySelector('.status-text')?.textContent ?? ''), text: () => plain(root.textContent),
    /** the rockets offered, row by row, as they stand */
    rows: () => root.querySelectorAll('.bsat-fly-alt-row').map((r) => r.all().map(keyed).filter((k): k is string => !!k)),
    press: (id: string) => { root.querySelector(`[data-k="sx:flyOn:${id}"]`)!.fire('click'); vi.runAllTimers(); },
  };
}

describe('the page has flown ahead', () => {
  // GOES-16's outcomes, from the flights of §7.4's record
  const MISSES = ['falcon9', 'atlasv551', 'longmarch3be', 'starship'];
  // and the rockets of its list of whose fairing the page says that it does not fit: its box is 4.72 m across, their shells 4.35, 4.35 and 4.2 m
  const TOO_SMALL = ['protonm', 'angaraa5', 'longmarch3be'];
  const end = (r: AheadRequest): MissionEnd => (MISSES.includes(r.ahead.vehicleId)
    ? { arrives: false, over: true, orbit: { perigee: 33_810e3, apogee: 35_695e3, inclination: 4.1 / DEG }, misses: ['perigee', 'inclination'], nodeOff: 0 }
    : { arrives: true, over: true, orbit: { perigee: 35_715e3, apogee: 35_717e3, inclination: 0 }, misses: [], nodeOff: 0 });

  it('GOES-16\'s list, one flight at a time and each once; those that miss stand after those that arrive, those too small for it last, and one that misses says by how much', () => {
    const d = design('goes16', { 'bus.dryMass': 2865 }), p = page(d);
    p.fly.render(false);
    vi.runAllTimers();
    const listed = p.rows().flat();
    expect(listed.length).toBeGreaterThan(5);
    for (let done = 0; done < listed.length; done++) {
      expect(asked, 'one flight at a time').toHaveLength(done + 1);
      expect(p.text()).toContain(`${done} of ${listed.length} done`);
      answer(end);
    }
    expect(asked.map((r) => r.ahead.vehicleId)).toEqual(listed);
    const [arrive, miss, tooSmall] = p.rows();
    expect(p.rows()).toHaveLength(3);
    const inMenu = VEHICLES.map((v) => v.id).filter((id) => listed.includes(id)), roomy = inMenu.filter((id) => !TOO_SMALL.includes(id));
    expect(arrive).toEqual(roomy.filter((id) => !MISSES.includes(id)));
    expect(miss).toEqual(roomy.filter((id) => MISSES.includes(id)));
    expect(tooSmall).toEqual(TOO_SMALL);
    expect(p.text()).toContain('On these the app’s test flight misses the orbit.');
    expect(p.text()).toContain('By this page’s estimate the satellite is larger than these rockets’ fairings:');
    expect(p.text()).not.toMatch(/now test-flying|is test-flying/);

    p.press('atlasv551');
    expect(p.says()).toContain('it misses. It ends at 33,810 × 35,695 km, inclined 4.1°; the mission’s orbit is 35,786 × 35,786 km, inclined 0.0°.');
    expect(p.rows().flat(), 'the list stays for a rocket that misses').toContain('ariane64');
    const l = launch(d, 'atlasv551');
    l.settle();
    expect(l.says()).toBe(p.says());
    // where Launch looks for another ascent first, the page says that this one is the standard one and that the other may arrive
    p.press('falcon9');
    expect(p.says()).toMatch(/on the rocket’s standard ascent: it misses\..* Launch first looks for an ascent made for this mission, and that one may arrive\.$/);
    p.press('ariane64');
    expect(p.says()).toMatch(/The app has test-flown this mission on the rocket’s standard ascent: it arrives\.$/);
    expect(p.rows(), 'no list for a rocket that arrives').toEqual([]);
    expect(asked, 'what is known is not flown again').toHaveLength(listed.length);
  }, 60_000);

  it('the rocket in the menu before those of a list', () => {
    const p = page(design('goes16', { 'bus.dryMass': 2866 }));
    p.fly.render(false);
    vi.runAllTimers();
    expect(asked).toHaveLength(1);
    // while the first of the list flies the student picks the last of it
    const last = p.rows().flat().at(-1)!;
    p.press(last);
    answer(end);
    expect(asked.map((r) => r.ahead.vehicleId).at(-1)).toBe(last);
    // the worker is busy with that one as the page opens on another design and the rocket of the Launch section, and looks through the others
    const q = page(design('goes16', { 'bus.dryMass': 2867 }), null, 'longmarch3be'), mass = (): number => asked.at(-1)!.ahead.payloadMassOverride!;
    q.fly.render(false);
    vi.runAllTimers();
    const before = mass();
    answer(end);
    expect([asked.at(-1)!.ahead.vehicleId, mass()]).toEqual(['longmarch3be', before + 1]);
    // it misses: the page says to choose one of the others, and has those flown next
    answer(end);
    expect(q.says()).toContain('Long March 3B/E may not bring this satellite all the way');
    expect(mass()).toBe(before + 1);
    expect(q.rows().flat()[0]).toBe(asked.at(-1)!.ahead.vehicleId);
  }, 60_000);

  it('the mission opened in Launch before the rest of a list that was under way', () => {
    const p = page(design('goes16', { 'bus.dryMass': 2868 }));
    p.fly.render(false);
    vi.runAllTimers();
    answer(end);
    expect(asked).toHaveLength(2);
    // the student goes to Launch by the menu above, where another mission is set; the page keeps its place behind it
    const l = launch(design('thaicom8', { 'bus.dryMass': 1271 }), 'falcon9');
    l.settle();
    answer(end);
    expect(asked.at(-1)!.ahead).toMatchObject(missionToFlyAhead(l.panel.getConfig()));
    answer(end);
    expect(l.says()).toContain('it misses');
    for (let n = 4; n <= p.rows().flat().length + 1; n++) { expect(asked).toHaveLength(n); answer(end); }
    expect(p.text()).not.toMatch(/now test-flying|is test-flying/);
  }, 60_000);

  it('a list in the making does not lose its first rockets to the limit on verdicts kept', () => {
    const p = page(design('rtaf-napa2'), 'soyuz21a');
    const kept = (p.fly as unknown as { checks: Map<string, unknown> }).checks;
    // as after eighteen changes of the design
    for (let i = 0; i < 396; i++) kept.set(`an older design ${i}`, {});
    p.fly.render(false);
    vi.runAllTimers();
    expect(p.text()).not.toContain('Looking through the other rockets');
    expect(p.rows().flat().length).toBeGreaterThan(5);
    expect(kept.size).toBeLessThanOrEqual(400);
  }, 60_000);
});
