/**
 * How the satellite's wings stand in its picture, and how many there are (S20
 * Phase 5, the owner's "go on mending" of 31 December 2026, ruling U1), read
 * from the SVG the bench shows. Written from the ruling, before the code.
 *
 * - AN ARRAY WHOSE WINGS TURN turns them about ±Y, so they stand out at right
 *   angles to the flight: about the one axis in line with the Earth's poles
 *   (`oneAxis`), or about that and, with the whole body, about the line to the
 *   Earth (`tracking`: what the page's sources say of Galileo, and what the
 *   design takes for Sentinel-2 and THEOS-2; ruling R4 of the round after). The
 *   note on the axes says it as the design's assumption, since it stands on all
 *   of them (the last points of that day). The picture is taken along the
 *   flight: +Y to the right and +Z, the Earth, down; the bus is as wide on the
 *   page as it is deep. Any other mount is drawn as it was: +X, the flight, to
 *   the right. So is every design that a lesson opens: the lessons are held,
 *   and their pictures with them.
 * - THE WINGS are as many as the satellite has: one on GOES-16 (its data book)
 *   and on Sentinel-2 (its mount's source), two on Thaicom 8 and on Galileo,
 *   and two where nothing is said. All together they have the design's area at
 *   the picture's scale, within 1 % (the picture rounds to a tenth of a pixel).
 *   One wing stands on one side, two on both.
 * - THE PANELS of a wing are as printed: four for Thaicom 8, five for GOES-16.
 * - SMAP HAS THREE PANELS IN ALL (ruling R3): one on a face of the body and one
 *   unfolded to each side of it, as JPL's drawing shows them. The ruling left it
 *   open to say so in a note where the picture could not take them; the picture
 *   takes them, so it has the three, alike, and a note counts them. It never
 *   says that nobody tells how many. Folded, the two at the sides lie over the
 *   middle one, behind each other as this page is turned: one panel is seen,
 *   and the note says where the two are.
 * - Nothing is drawn outside the picture, in either pose.
 *
 * Vitest runs in `node`, so the few calls the drawing makes on the DOM are
 * answered by the small stand-in below; the bench itself is in the browser
 * journeys r3-bench-drawings and satellite-marks.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { en } from '../src/i18n/en';
import { ru } from '../src/i18n/ru';
import { th } from '../src/i18n/th';
import { PACK_SOURCES } from '../src/lessons/pack-sources';
import { designFromTemplate, withChoice } from '../src/design/satellite-model';
import { satelliteDrawing } from '../src/design/satellite-drawing';
import { renderSatelliteSvg } from '../src/ui/build/satellite-svg';
import type { SatelliteDesign } from '../src/design/satellite-spec';

/** A node of the picture: its name, its attributes and what is in it. */
class Shape {
  readonly attrs: Record<string, string> = {};
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> = {};
  children: Shape[] = [];
  textContent = '';
  constructor(readonly tag: string) {}
  setAttribute(k: string, v: string): void { this.attrs[k] = String(v); }
  append(...nodes: Shape[]): void { this.children.push(...nodes); }
  replaceChildren(...nodes: Shape[]): void { this.children = nodes; }
  addEventListener(): void { /* the keyboard's way in is the bench's list of parts */ }
  get classes(): string[] { return (this.attrs.class ?? '').split(' '); }
  all(): Shape[] { return this.children.flatMap((c) => [c, ...c.all()]); }
  find(cls: string): Shape[] { return this.all().filter((n) => n.classes.includes(cls)); }
  num(k: string): number { return Number(this.attrs[k]); }
}

beforeEach(() => { vi.stubGlobal('document', { createElementNS: (_: string, tag: string) => new Shape(tag) }); });
afterEach(() => { vi.unstubAllGlobals(); });

const BOX = { width: 2400, height: 900 };
const design = (id: string): SatelliteDesign => designFromTemplate(id, 'x', 'x');

function picture(d: SatelliteDesign, pose: 'deployed' | 'stowed' = 'deployed'): Shape {
  const r = satelliteDrawing(d);
  if (!r.ok) throw new Error(r.invalid.join());
  const root = new Shape('svg');
  renderSatelliteSvg(root as unknown as SVGSVGElement, r.drawing, BOX, { highlight: null, title: 'x', pose });
  return root;
}

/** The axis that points right on the page and the one that points down, by where their names stand. */
function axes(root: Shape): { right: string; down: string } {
  const names = root.find('sd-axes')[0].all().filter((n) => n.tag === 'text');
  expect(names.map((n) => n.textContent).sort()).toEqual(['+X', '+Y', '+Z']);
  const most = (k: 'x' | 'y'): string => names.reduce((a, b) => (b.num(k) > a.num(k) ? b : a)).textContent;
  return { right: most('x'), down: most('y') };
}

/** The bus on the page, px. */
function bus(root: Shape): { x: number; width: number; height: number } {
  const [r] = root.find('sd-bus');
  return { x: r.num('x'), width: r.num('width'), height: r.num('height') };
}

interface Panel { x: number; y: number; width: number; height: number }
/**
 * The array's panels as they are drawn, each a box: a rectangle of the array,
 * cut where a line stands between one panel and the next.
 */
function panels(root: Shape): Panel[] {
  const parts = root.all().filter((n) => n.dataset.part === 'arrays').flatMap((n) => [n, ...n.all()]);
  const lines = parts.filter((n) => n.tag === 'line' && n.classes.includes('sd-cellline') && n.num('x1') === n.num('x2'));
  return parts.filter((n) => n.tag === 'rect').flatMap((r) => {
    const x = r.num('x'), y = r.num('y'), width = r.num('width'), height = r.num('height');
    const cuts = lines.filter((l) => l.num('x1') > x && l.num('x1') < x + width && l.num('y1') < y + height && l.num('y2') > y).map((l) => l.num('x1')).sort((p, q) => p - q);
    const edges = [x, ...cuts, x + width];
    return edges.slice(1).map((e, k): Panel => ({ x: edges[k], y, width: e - edges[k], height }));
  });
}
/** The panels on each side of the body and those on it, by where their middles stand. */
function placed(root: Shape): { left: Panel[]; on: Panel[]; right: Panel[] } {
  const b = bus(root), all = panels(root), middle = (p: Panel): number => p.x + p.width / 2;
  return {
    left: all.filter((p) => middle(p) < b.x), right: all.filter((p) => middle(p) > b.x + b.width),
    on: all.filter((p) => middle(p) >= b.x && middle(p) <= b.x + b.width),
  };
}
const area = (parts: readonly Panel[]): number => parts.reduce((sum, w) => sum + w.width * w.height, 0);

const WINGED = [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES].filter((t) => ['tracking', 'oneAxis', 'sunSide'].includes(t.design.power.mount)).map((t) => t.id);
/** What the satellites' own sources say; the others have as many as their template says, or two. */
const WINGS: Record<string, number> = { goes16: 1, sentinel2: 1, thaicom8: 2, galileo: 2 };
/** The mounts whose wings turn. */
const TURNS: readonly string[] = ['oneAxis', 'tracking'];
/** The designs the lessons of the packs start from, by lesson: held, so that a lesson looks as it did. */
const HELD: readonly (readonly [string, SatelliteDesign])[] = Object.values(PACK_SOURCES).flatMap((s) => s.lessons as readonly unknown[]).flatMap((raw) => {
  const l = raw as { id: string; kind?: string; start?: { template?: string; design?: SatelliteDesign } };
  return l.kind === 'design' && l.start ? [[l.id, l.start.design ?? design(l.start.template!)] as const] : [];
});
const wingsOf = (id: string): number => WINGS[id] ?? ([...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES].find((t) => t.id === id) as { wings?: number }).wings ?? 2;

describe('the wings in the satellite\'s picture', () => {
  it('stand at right angles to the flight where they turn, and along it where they do not', () => {
    const seen: Record<string, string> = {}, ruled: Record<string, string> = {};
    for (const { id, design: { power: { mount } } } of SATELLITE_TEMPLATES) {
      if (!WINGED.includes(id)) continue;
      const at = axes(picture(design(id)));
      seen[`${id} (${mount})`] = at.right;
      ruled[`${id} (${mount})`] = TURNS.includes(mount) ? '+Y' : '+X';
      expect(at.down, id).toBe('+Z');
    }
    expect(seen).toEqual(ruled);
    // the four it was wrong of, one round after the other, and the one it was right of
    expect(['thaicom8', 'goes16', 'galileo', 'sentinel2', 'smap'].map((id) => design(id).power.mount)).toEqual(['oneAxis', 'oneAxis', 'tracking', 'tracking', 'sunSide']);
  });

  it('stay where they were in every lesson that opens a design', () => {
    const turning = HELD.filter(([, d]) => TURNS.includes(d.power.mount));
    // the lesson in the Russian pack and the two in the Thai ones that open on wings: without them this test holds nothing
    expect(turning.length).toBeGreaterThanOrEqual(3);
    for (const [lesson, d] of HELD) {
      const g = satelliteDrawing(d);
      if (!g.ok) throw new Error(lesson);
      expect([axes(picture(d)).right, g.drawing.across], lesson).toEqual(['+X', d.bus.size.width]);
      if (g.drawing.wings) {
        const { left, on, right } = placed(picture(d));
        expect([left.length > 0, on.length, right.length > 0], lesson).toEqual([true, 0, true]);
      }
    }
  });

  it.each(['thaicom8', 'sentinel2', 'galileo', 'gistda-theos2', 'smap'])('turn with the mount the student picks on %s, the bus with them', (id) => {
    // three edges of different lengths, so the page's width says which way it is seen
    const base = design(id);
    const d: SatelliteDesign = { ...base, bus: { ...base.bus, size: { width: 1, height: 1.5, depth: 2 } } };
    const seen = (mount: string): [string, number] => {
      const root = picture(withChoice(d, 'mount', mount)), b = bus(root);
      return [axes(root).right, Number(((b.width / b.height) * 1.5).toFixed(2))];
    };
    for (const mount of TURNS) expect(seen(mount), mount).toEqual(['+Y', 2]);
    for (const mount of ['sunSide', 'body', 'spinner', 'zenith']) expect(seen(mount), mount).toEqual(['+X', 1]);
  });

  it('are as many as the satellite has, with the area the design gives them together', () => {
    for (const id of WINGED) {
      const d = design(id), root = picture(d), { left, on, right } = placed(root);
      const sides = [left, right].filter((side) => side.length > 0);
      expect(sides, `${id}: wings`).toHaveLength(wingsOf(id));
      if (id !== 'smap') expect(on, `${id}: on the body`).toEqual([]);
      const scale = bus(root).height / d.bus.size.height;
      expect(Math.abs(area([...left, ...on, ...right]) / scale ** 2 / d.power.arrayArea - 1), `${id}: area`).toBeLessThanOrEqual(0.01);
      if (sides.length === 2) expect(Math.abs(area(left) / area(right) - 1), `${id}: two alike`).toBeLessThanOrEqual(0.01);
    }
  });

  it('stay as many when the student gives them another area', () => {
    const d = design('goes16');
    const { left, right } = placed(picture({ ...d, power: { ...d.power, arrayArea: 40 } }));
    expect([left, right].filter((side) => side.length > 0)).toHaveLength(1);
  });

  it('have the panels their makers print: four a wing on Thaicom 8, five on GOES-16', () => {
    for (const [id, panels] of [['thaicom8', 4], ['goes16', 5]] as const) {
      // folded for the launch: a rectangle for each panel, on as many sides as there are wings
      const folded = picture(design(id), 'stowed').find('sd-folded');
      expect(folded, `${id}: folded`).toHaveLength(panels * wingsOf(id));
      // out: as many boxes in a wing, or one box with a line between each two
      const root = picture(design(id)), n = wingsOf(id);
      const lines = root.find('sd-cellline').length / n, boxes = root.find('sd-wing').length / n;
      expect(Math.max(boxes, lines + 1), `${id}: out`).toBe(panels);
    }
  });

  it('fold on the side they stand on', () => {
    for (const id of ['goes16', 'thaicom8']) {
      const out = placed(picture(design(id))), folded = placed(picture(design(id), 'stowed'));
      expect([folded.left.length > 0, folded.right.length > 0], id).toEqual([out.left.length > 0, out.right.length > 0]);
    }
  });

  it('are inside the picture, folded or out', () => {
    for (const id of [...WINGED, 'rtaf-napa2']) for (const pose of ['deployed', 'stowed'] as const) {
      const root = picture(design(id), pose);
      for (const r of root.all().filter((n) => n.tag === 'rect')) {
        const at = `${id} ${pose} ${r.attrs.class}`;
        expect(r.num('x'), at).toBeGreaterThanOrEqual(0);
        expect(r.num('y'), at).toBeGreaterThanOrEqual(0);
        expect(r.num('x') + r.num('width'), at).toBeLessThanOrEqual(BOX.width + 0.1);
        expect(r.num('y') + r.num('height'), at).toBeLessThanOrEqual(BOX.height + 0.1);
      }
    }
  });
});

describe('SMAP\'s panels', () => {
  const DICTS = { en, ru, th } as Record<string, Record<string, string>>;
  const THREE: Record<string, RegExp> = { en: /\bthree\b|\b3\b/i, ru: /(^|[^а-яё])(три|трёх|трех|3)(?![а-яё])/i, th: /สาม|3/ };
  const AREA: Record<string, RegExp> = { en: /\barea\b/i, ru: /площад/i, th: /พื้นที่/ };
  /** What the bench writes under the picture, in a language: a sentence for each thing the drawing takes for granted (`build.sat.preview.assume.*`). */
  const notes = (lang: string): string[] => {
    const r = satelliteDrawing(design('smap'));
    if (!r.ok) throw new Error(r.invalid.join());
    return r.drawing.assumptions.map((a) => DICTS[lang][`build.sat.preview.assume.${a}`] ?? `no sentence for ${a}`);
  };

  it('are three in all, one on the body and one to each side, and a note says so, and that the design gives their area alone', () => {
    const { left, on, right } = placed(picture(design('smap')));
    expect([left.length, on.length, right.length]).toEqual([1, 1, 1]);
    // the three are of one size: JPL's file gives one area for them together
    for (const p of [...left, ...right]) expect(Math.abs((p.width * p.height) / (on[0].width * on[0].height) - 1)).toBeLessThanOrEqual(0.02);
    for (const lang of Object.keys(DICTS)) expect(notes(lang).filter((n) => THREE[lang].test(n) && AREA[lang].test(n)), lang).toHaveLength(1);
  });

  it('are never said to be unknown: its sources count them', () => {
    const NOBODY: Record<string, RegExp> = { en: /nobody|no source|not (said|known|published)/i, ru: /не говорят|никто|неизвестно|не указан/i, th: /ไม่มีแหล่ง|ไม่มีใคร|ไม่ทราบ/ };
    for (const lang of Object.keys(DICTS)) expect(notes(lang).filter((n) => NOBODY[lang].test(n)), lang).toEqual([]);
    // and the sentence itself stays for those of whom it is true
    expect(notes('en').join(' ')).not.toContain('no sentence for');
  });

  it('fold one over the other on the body: one is seen, of the size it has when they are out, and the note says where the two are', () => {
    const out = placed(picture(design('smap'))), root = picture(design('smap'), 'stowed'), folded = placed(root);
    expect([folded.left.length, folded.on.length, folded.right.length]).toEqual([0, 1, 0]);
    const [seen] = folded.on, b = bus(root), was = out.on[0], wide = bus(picture(design('smap')));
    expect(Math.abs((seen.width / b.width) / (was.width / wide.width) - 1)).toBeLessThanOrEqual(0.02);
    const FOLDED: Record<string, RegExp> = { en: /folded over/, ru: /поверх/, th: /พับทับ/ };
    for (const lang of Object.keys(DICTS)) expect(notes(lang).filter((n) => FOLDED[lang].test(n)), lang).toHaveLength(1);
  });
});

describe('the note on the axes', () => {
  /** Every sentence there is on the axes (`build.sat.preview.assume.axes…`), in the three languages. */
  const keys = Object.keys(en).filter((k) => k.startsWith('build.sat.preview.assume.axes'));
  const TURN: Record<string, RegExp> = { en: /\bturn(s|ing)?\b|\brotat/i, ru: /поворачива|вращ|поворот/i, th: /หมุน/ };
  const EARTH: Record<string, RegExp> = { en: /Earth/, ru: /Земл/, th: /โลก/ };
  const DICTS = { en, ru, th } as Record<string, Record<string, string>>;
  const says = (k: string): boolean[] => Object.keys(DICTS).map((lang) => (DICTS[lang][k] ?? '').split(/[.:](?:\s|$)|;/).some((part) => TURN[lang].test(part) && EARTH[lang].test(part)));

  it('says of wings that follow the Sun fully that the body turns too, about the line to the Earth, in the three languages', () => {
    const which = keys.filter((k) => says(k).some(Boolean));
    expect(which, keys.join()).toHaveLength(1);
    expect(says(which[0]), which[0]).toEqual([true, true, true]);
    // as what this design takes, not as a fact: Sentinel-2's real wing turns about one axis and leans, and the page takes it as following the Sun
    const TAKEN: Record<string, RegExp> = { en: /\btaken\b|\bassum/i, ru: /принят|считается|считаем/i, th: /ถือว่า|สมมติ/ };
    for (const lang of Object.keys(DICTS)) {
      const part = DICTS[lang][which[0]].split(/\. |ภาพนี้/).find((p) => TURN[lang].test(p) && EARTH[lang].test(p) && TAKEN[lang].test(p));
      expect(part, `${lang}: ${DICTS[lang][which[0]]}`).toBeDefined();
    }
    // still seen along the flight: +Y along the wings, +X into the page
    for (const d of Object.values(DICTS)) for (const axis of ['+X', '+Y', '+Z']) expect(d[which[0]]).toContain(axis);
  });

  it('does not say it of wings that turn about one axis only: such a body does not turn so', () => {
    expect(says('build.sat.preview.assume.axesAlong')).toEqual([false, false, false]);
    expect(says('build.sat.preview.assume.axes')).toEqual([false, false, false]);
  });
});
