/**
 * Rockets whose fairing is smaller than the satellite stand last in "Fly it"'s
 * list. Written from docs/development/plan/S20-P5-satellite.md §7.5 alone, by
 * another author than the rule's. tests/turn-flown-ahead.test.ts holds the order
 * of GOES-16's list as its flights come in; this file holds the rule and its
 * bounds on the page, as a student finds them.
 *
 * CRITERIA:
 * - WHICH (rule 1): larger than the fairing itself, by the sizes in the data and
 *   not by the app's function: the diagonal of the box against the shell's
 *   diameter, its height against the shell's length above the adapter. The same
 *   size still fits. Not one that only "may not fit", and not one with no fairing.
 * - O1 and O2, the fourteen designs and every rocket in the menu in turn: at the
 *   first drawing, after each result and at the end no rocket too small stands
 *   before one large enough, none leaves the list or comes in, and the order
 *   among those large enough and among those too small is §7.4's.
 * - O3: a button's words are the verdict that the box gives when it is pressed,
 *   and each mission of a list is flown ahead once.
 * - O4 and rules 4 and 5: no line is untrue of its row or of the list, in three
 *   languages. Two satellites were made for it: one that only rockets too small
 *   for it are ready to fly, and one that no rocket here can both hold and fly.
 *   Then the box does not ask to choose another.
 * - What stays (rule 6): a press picks the rocket, its note says "does not fit",
 *   and it can be flown.
 * - A rocket of one's own in the Launch section is held to its own fairing.
 * - THE KEYBOARD AND THE MENU stay where they are as the list is found and as
 *   results come in (added when the change was read, 2027-01-01: where every
 *   rocket was too small the menu was made anew as the search ended, and closed
 *   under the reader's hand).
 *
 * The results of the flights are made up here, so that every list has rockets
 * that arrive and rockets that miss; GOES-16's are those of §7.4's record.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MissionEnd } from '../src/config/mission-ahead';
import { missionVerdict, type Feasibility } from '../src/config/verdict';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { VEHICLES, vehicleById } from '../src/data/vehicles';
import { designFromTemplate, withSso, withValue } from '../src/design/satellite-model';
import { tooSmallFor, type DesignCheck } from '../src/design/satellite-verdict';
import type { SatelliteDesign } from '../src/design/satellite-spec';
import { setLang, t, type Lang } from '../src/i18n';
import { defaultMissionState } from '../src/lessons/config';
import type { VehicleSpec } from '../src/types';
import type { AheadReply, AheadRequest } from '../src/ui/build/readiness-job';
import { SatelliteFly } from '../src/ui/build/satellite-fly';
import { Node } from './page-elements.helper';

const FROM = new Date(Date.UTC(2026, 9, 1, 12));
const plain = (s: string): string => s.replace(/\u2060/g, '').replace(/[\s\u00a0\u202f]+/g, ' ').trim();
const line = (key: string): string => plain(t(`build.sat.fly.alts.${key}`));

/** The one worker, and what it was asked; `answer` gives the result of the flight under way. */
const asked: AheadRequest[] = [];
let worker: { onmessage: (e: { data: AheadReply }) => void } | null = null;
const ARRIVES: MissionEnd = { arrives: true, over: true, orbit: { perigee: 35_715e3, apogee: 35_717e3, inclination: 0 }, misses: [], nodeOff: 0 };
const MISSES: MissionEnd = { arrives: false, over: true, orbit: { perigee: 33_810e3, apogee: 35_695e3, inclination: 0.0711 }, misses: ['perigee', 'inclination'], nodeOff: 0 };
const answer = (misses: (vehicle: string) => boolean): void => {
  const r = asked.at(-1)!;
  worker!.onmessage({ data: structuredClone({ id: r.id, type: 'ahead' as const, end: misses(r.ahead.vehicleId) ? MISSES : ARRIVES }) });
};
/** Every other rocket of the fleet misses. */
const everyOther = (vehicle: string): boolean => VEHICLES.findIndex((v) => v.id === vehicle) % 2 === 1;
/** Have the flights flown to the last one wanted, and `each` done after every result. */
const flyAll = (misses: (vehicle: string) => boolean, each: () => void = () => undefined): void => {
  for (let n = asked.length - 1; asked.length > n;) { n = asked.length; if (n) answer(misses); each(); }
};

const body = new Node('body'), focus = vi.spyOn(Node.prototype, 'focus');
const onScreen = { createElement: (tag: string) => new Node(tag), createDocumentFragment: () => new Node('#fragment'), activeElement: null as Node | null, body, documentElement: { lang: 'en' } };
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('Worker', class { onmessage!: (e: { data: AheadReply }) => void; constructor() { worker = this; } postMessage(r: AheadRequest): void { asked.push(r); } terminate(): void { /* kept */ } });
  vi.stubGlobal('document', onScreen);
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  focus.mockImplementation(function (this: Node) { onScreen.activeElement = this; });
});
afterAll(() => { focus.mockRestore(); vi.useRealTimers(); vi.unstubAllGlobals(); });
afterEach(() => setLang('en'));
// no box is left from the test before, and nothing that it wanted flown
beforeEach(() => {
  body.replaceChildren();
  onScreen.activeElement = null;
  if (asked.length) flyAll(() => false);
  asked.length = 0;
});

const design = (id: string, over: Record<string, number> = {}): SatelliteDesign =>
  Object.entries(over).reduce((d, [path, value]) => withValue(d, path, value), designFromTemplate(id, `s-${id}`, id));
const square = (d: SatelliteDesign, width: number): SatelliteDesign => withValue(withValue(d, 'bus.size.width', width), 'bus.size.depth', width);
/** SMAP with a body 4 m square, to a plane that only Kourou and Sriharikota are near enough to: their rockets are ready, and all too small. */
const READY_BUT_SMALL = withValue(withSso(square(design('smap'), 4), false), 'orbit.inclination', 15);
/** SMAP as it is but for a body 3.9 m square, which only Starship and Saturn V could hold, and neither flies to its plane. */
const NONE_HOLDS = square(design('smap'), 3.9);

/** The satellite is larger than the fairing itself, by the sizes in the data. */
function tooSmall(vehicle: VehicleSpec, d: SatelliteDesign): boolean {
  const f = vehicle.fairing, { width, depth, height } = d.bus.size;
  return !!f && (Math.sqrt(width ** 2 + depth ** 2) > f.diameter || height > f.length - (f.adapter ?? 0));
}

interface Button { id: string; level: string; ahead?: string; text: string }
/** "Fly it" on the page, with the Launch section as it opens, or with a rocket of one's own there. */
function page(d: SatelliteDesign, flyVehicle: string | null = null, own?: VehicleSpec) {
  const launchNow = { ...defaultMissionState(), ...(own && { vehicleId: own.id, vehicleSpec: own, siteId: own.sites[0] }), launchTime: FROM };
  const ws = { design: d, flyVehicle, worked: () => ({ stale: false }) }, flown: unknown[] = [];
  const fly = new SatelliteFly(ws as never, { launchMission: () => launchNow, fly: (doc) => { flown.push(doc); return true; } }, 'sx:'), root = fly.root as unknown as Node;
  body.append(root);
  const keyed = (key: string): Node | null => root.querySelector(`[data-k="sx:${key}"]`);
  const draw = (): void => fly.render(false), open = (): void => { draw(); vi.runAllTimers(); };
  return {
    d, ws, draw, open, flown, menu: () => keyed('flyVehicle')!, button: (id: string) => keyed(`flyOn:${id}`)!, go: () => keyed('fly')!, text: () => plain(root.textContent),
    /** the rows of the list, each with the line that stands over it */
    rows: (): { line: string; row: Button[] }[] => {
      const out: { line: string; row: Button[] }[] = [];
      let over = '';
      for (const n of (root.querySelector('.bsat-fly-alts')?.kids ?? []) as Node[]) {
        if (n.tag === 'p') over = plain(n.textContent);
        else out.push({ line: over, row: n.kids.map((b) => b as Node).map((b) => ({ id: b.dataset.k.split(':').pop()!, level: b.dataset.verdict, ahead: b.dataset.ahead, text: b.title })) });
      }
      return out;
    },
    pick: (id: string) => { ws.flyVehicle = id; open(); },
    press: (id: string) => { keyed(`flyOn:${id}`)!.fire('click'); vi.runAllTimers(); },
    fit: () => root.all().find((n) => n.dataset.fairingFit)!.dataset.fairingFit,
    light: () => { const n = root.querySelector('.bsat-fly-verdict')!; return { level: n.dataset.verdict, text: plain(n.querySelector('.status-text')!.textContent) }; },
    /** what the page has worked out of each rocket, with what its flight came to by the button or the light */
    verdicts: () => new Map([...(fly as unknown as { checks: Map<string, DesignCheck> }).checks.values()].map((c) => [c.cfg.vehicleId, missionVerdict(c.input)])),
  };
}
type Page = ReturnType<typeof page>;
const ids = (p: Page): string[][] => p.rows().map((r) => r.row.map((b) => b.id));

/** §7.4's order: ready; a caution that is no matter of arriving or is cleared, one not flown yet, one that may miss; and those that miss. */
const place = (v: Feasibility, ahead?: string): number =>
  (v.level === 'ok' ? 0 : ahead === 'misses' ? 4 : ahead === 'arrives' ? 1 : v.mayMiss ? 3 : ahead === 'open' ? 2 : 1);
/** O1, O2 and O4 on the list that stands on the page for the rocket `picked` in the menu. */
function holds(p: Page, picked: string, when: string): void {
  const rows = p.rows(), listed = rows.flatMap((r) => r.row), verdicts = p.verdicts(), small = (id: string): boolean => tooSmall(vehicleById(id), p.d);
  const can = VEHICLES.map((v) => v.id).filter((id) => id !== picked && (verdicts.get(id)?.level ?? 'fail') !== 'fail');
  // no list stands under a rocket that can fly it, and none where no other can
  if (!listed.length) { if (p.light().level === 'fail') expect(can, when).toEqual([]); return; }
  const ahead = new Map(listed.map((b) => [b.id, b.ahead]));
  const ordered = (of: string[]): string[] => of.map((id, i) => ({ id, i })).sort((a, b) => place(verdicts.get(a.id)!, ahead.get(a.id)) - place(verdicts.get(b.id)!, ahead.get(b.id)) || a.i - b.i).map((x) => x.id);
  // the Launch section's own rocket, Soyuz-2.1a, is the first of the fleet as it is of the menu
  expect(listed.map((b) => b.id), `${when}: those large enough, then those too small, each in §7.4's order`).toEqual([...ordered(can.filter((id) => !small(id))), ...ordered(can.filter(small))]);
  for (const { line: over, row } of rows) {
    const isSmall = over === line('tooSmall') || over === line('tooSmallAll');
    for (const b of row) expect(small(b.id), `${when}: ${b.id} under "${over}"`).toBe(isSmall);
    if (over === line('lead')) expect(row.every((b) => b.level === 'ok'), when).toBe(true);
    if (over === line('cautionOnly')) expect(listed.some((b) => b.level === 'ok'), `${when}: "no rocket here is ready"`).toBe(false);
    if (over === line('misses')) expect(row.every((b) => b.ahead === 'misses'), when).toBe(true);
    if (over === line('tooSmallAll')) expect(listed.every((b) => small(b.id)), when).toBe(true);
  }
}

describe('which rockets are too small', () => {
  const box = square(design('sentinel2', { 'bus.size.height': 5 }), 3), across = Math.sqrt(18);
  const shell = (diameter: number, length: number, adapter?: number): VehicleSpec => ({ ...vehicleById('falcon9'), fairing: { ...vehicleById('falcon9').fairing!, diameter, length, adapter } });
  it('those whose fairing itself is smaller, measured across the corners and above the adapter', () => {
    const small = (v: VehicleSpec): boolean => tooSmallFor(box)({ vehicle: v, from: FROM });
    expect(small(shell(across * 1.0001, 9))).toBe(false);
    expect(small(shell(across * 0.9999, 9))).toBe(true);
    expect(small(shell(9, 5))).toBe(false);
    expect(small(shell(9, 4.999))).toBe(true);
    expect(small(shell(9, 5.5, 0.4))).toBe(false);
    expect(small(shell(9, 5.5, 0.6)), 'the adapter takes its part of the length').toBe(true);
    const { fairing, ...bare } = shell(1, 1);
    expect(fairing).toBeDefined();
    expect(small(bare as VehicleSpec), 'no fairing to be too small').toBe(false);
  });
});

describe('the list of each of the fourteen designs', () => {
  for (const tpl of [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES]) {
    it(`${tpl.id}, as it opens and with every rocket of the menu picked`, () => {
      const p = page(design(tpl.id));
      p.open();
      holds(p, p.menu().value, 'first drawing');
      flyAll(everyOther, () => holds(p, p.menu().value, `after ${asked.length} flights`));
      let lists = 0;
      const said = new Map<string, string>();
      for (const v of VEHICLES) {
        p.pick(v.id);
        holds(p, v.id, `${v.id} picked`);
        flyAll(everyOther, () => holds(p, v.id, `${v.id} picked, after ${asked.length} flights`));
        // the note under the menu says "does not fit" of those that the lists have last, and of no other
        expect(p.fit() === 'tooBig', `the note on ${v.id}`).toBe(tooSmall(v, p.d));
        said.set(v.id, p.light().text);
        if (p.rows().length) lists++;
      }
      expect(lists, 'rockets that cannot fly it, or miss').toBeGreaterThan(0);
      // O3: what a button says is what the box says of that rocket once it is picked
      p.pick(VEHICLES.find((v) => p.verdicts().get(v.id)!.level === 'fail')!.id);
      for (const b of p.rows().flatMap((r) => r.row)) expect(said.get(b.id)!.startsWith(plain(b.text)), `${b.id}: ${b.text}`).toBe(true);
      const flown = asked.map((r) => r.ahead.vehicleId);
      expect(new Set(flown).size, 'each mission is flown ahead once').toBe(flown.length);
      expect(flown.every((id) => p.verdicts().get(id)!.ahead === 'open')).toBe(true);
    }, 60_000);
  }
});

describe('GOES-16', () => {
  // what its flights come to, from §7.4's record
  const misses = (id: string): boolean => ['falcon9', 'atlasv551', 'longmarch3be', 'starship'].includes(id), SMALL = ['protonm', 'angaraa5', 'longmarch3be'];
  it('has Proton-M, Angara-A5 and Long March 3B/E last from the first drawing on, and flies them last', () => {
    const p = page(design('goes16', { 'bus.dryMass': 2870 }));
    p.open();
    const first = ids(p).flat();
    expect(first.slice(-3)).toEqual(SMALL);
    expect(first[0]).toBe('falconheavy');
    // "may not fit" moves none: Atlas V 551, whose sister launched the real one, stands among the others
    expect(ids(p).at(-1)).not.toContain('atlasv551');
    flyAll(misses, () => expect(ids(p).at(-1)).toEqual(SMALL));
    expect(asked.map((r) => r.ahead.vehicleId)).toEqual(first);
    expect(ids(p)).toEqual([['falconheavy', 'vulcan', 'ariane64', 'longmarch5'], ['falcon9', 'atlasv551', 'starship'], SMALL]);
  }, 60_000);

  it('can still be given one that is too small: its note says so, its verdict stands, and it flies', () => {
    const p = page(design('goes16', { 'bus.dryMass': 2871 }));
    p.open();
    flyAll(misses);
    p.press('protonm');
    expect([p.menu().value, p.fit(), p.light().level]).toEqual(['protonm', 'tooBig', 'warn']);
    expect(p.text()).toContain('Does not fit the fairing');
    expect(p.light().text).toContain('it arrives');
    expect(ids(p), 'no list under a rocket that arrives').toEqual([]);
    expect(p.go().disabled).toBe(false);
    p.go().fire('click');
    expect(p.flown).toHaveLength(1);
    // one that is too small and misses keeps the list, itself not in it
    p.pick('longmarch3be');
    expect([p.fit(), ids(p).at(-1)]).toEqual(['tooBig', ['protonm', 'angaraa5']]);
    expect(p.light().text).toContain('it misses');
  }, 60_000);

  it('keeps the keyboard on the rocket it was on and the menu as it is while the results come in', () => {
    const p = page(design('goes16', { 'bus.dryMass': 2872 }));
    p.open();
    const menu = p.menu();
    for (const id of ['longmarch3be', 'falcon9']) {
      p.button(id).focus();
      const before = p.button(id);
      answer(misses);
      expect(p.button(id) === before, 'the list is drawn anew').toBe(false);
      expect(onScreen.activeElement === p.button(id), id).toBe(true);
    }
    menu.focus();
    flyAll(misses, () => { expect(p.menu() === menu && onScreen.activeElement === menu, 'the menu and the keyboard on it').toBe(true); });
  }, 60_000);
});

describe('what the lines say', () => {
  it('a satellite that only rockets too small for it are ready to fly: no line says that none is', () => {
    const p = page(READY_BUT_SMALL);
    p.open();
    const check = (when: string): void => {
      holds(p, 'soyuz21a', when);
      const rows = p.rows(), last = rows.at(-1)!;
      expect(last.row.slice(0, 3).map((b) => `${b.id} ${b.level}`), when).toEqual(['ariane64 ok', 'vegac ok', 'pslvxl ok']);
      expect(last.line).toBe(line('tooSmall'));
      expect(rows.slice(0, -1).flatMap((r) => r.row.map((b) => b.id)).sort(), when).toEqual(['saturnv', 'starship']);
      expect(p.text(), when).not.toContain('no rocket here is ready');
      // the two that could hold it may yet bring it there: another is to be chosen
      expect(p.light().text, when).toContain('Choose another');
    };
    check('first drawing');
    for (const [lang, none] of [['en', /no rocket here is ready/], ['th', /ไม่มีลำใดในรายการนี้ที่พร้อม/], ['ru', /ни одна ракета здесь не готова/]] as [Lang, RegExp][]) {
      setLang(lang);
      p.open();
      expect(line('cautionOnly'), 'the sentence that would be untrue').toMatch(none);
      expect(p.text(), lang).not.toMatch(none);
      expect(p.rows().map((r) => r.line), lang).toEqual([line('cautionRoom'), line('tooSmall')]);
    }
    setLang('en');
    p.open();
    flyAll((id) => id === 'starship', () => check(`after ${asked.length} flights`));
    expect(p.rows().map((r) => r.line)).toEqual([line('cautionRoom'), line('misses'), line('tooSmall')]);
  }, 60_000);

  it('one that no rocket here can both hold and fly: the line says so, and the box does not ask to choose another', () => {
    const p = page(NONE_HOLDS);
    for (const lang of ['en', 'th', 'ru'] as Lang[]) {
      setLang(lang);
      p.open();
      expect(p.rows().map((r) => r.line), lang).toEqual([line('tooSmallAll')]);
      expect(ids(p)[0].length, lang).toBeGreaterThan(5);
      expect(p.text()).not.toContain(plain(t('build.sat.fly.choose')));
      // the verdict on the rocket in the menu, as the Launch section gives it; the note over it offers a choice and asks for none
      expect(p.light(), lang).toEqual({ level: p.verdicts().get('soyuz21a')!.level, text: expect.stringContaining(plain(p.verdicts().get('soyuz21a')!.text)) });
      expect(p.text(), lang).toContain(plain(t('build.sat.fly.real.none', { name: 'Delta II', vehicle: 'Soyuz-2.1a' })));
    }
  }, 60_000);

  it('and the menu over it stays as it was when the search has found that', () => {
    const p = page(square(design('smap'), 3.91));
    p.draw();
    const menu = p.menu();
    expect(p.text()).toContain(line('looking'));
    menu.focus();
    vi.runAllTimers();
    expect(p.rows().map((r) => r.line)).toEqual([line('tooSmallAll')]);
    expect(p.menu() === menu, 'a menu that is open stays open').toBe(true);
    expect(onScreen.activeElement === menu).toBe(true);
    expect(p.text()).not.toContain('Choose a rocket');
  }, 60_000);
});

describe('a rocket of one\'s own in the Launch section', () => {
  it('is held to its own fairing', () => {
    const falcon = vehicleById('falcon9'), own = (diameter: number): VehicleSpec => ({ ...structuredClone(falcon), id: 'my-rocket', name: 'My rocket', fairing: { ...falcon.fairing!, diameter } });
    // NAPA-2's box is 0.39 m across, and Proton-M cannot reach its plane
    for (const [diameter, last] of [[0.3, true], [5, false]] as const) {
      body.replaceChildren();
      const p = page(design('napa2'), 'protonm', own(diameter));
      p.open();
      const rows = p.rows(), at = rows.findIndex((r) => r.row.some((b) => b.id === 'my-rocket'));
      expect(rows[at].line === line('tooSmall'), `a fairing of ${diameter} m`).toBe(last);
      if (!last) expect(rows[0].row[0].id, 'first in the list as in the menu').toBe('my-rocket');
    }
  }, 60_000);

  it('a size that is being typed draws no list and breaks nothing', () => {
    const p = page(design('napa2'));
    p.open();
    p.ws.design = withValue(p.d, 'bus.size.width', NaN);
    p.open();
    expect(ids(p)).toEqual([]);
    expect(p.go().disabled).toBe(true);
  }, 60_000);
});
