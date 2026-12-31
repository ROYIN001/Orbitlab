/**
 * How the satellite's wings stand in its picture, and how many there are (S20
 * Phase 5, the owner's "go on mending" of 31 December 2026, ruling U1), read
 * from the SVG the bench shows. Written from the ruling, before the code.
 *
 * - AN ARRAY THAT TURNS, on one axis or with the body turning too (`tracking`:
 *   ruling R4 of the next round), turns about ±Y, across the flight, so its
 *   wings stand out along ±Y. Its picture is taken along the flight: +Y to the
 *   right and +Z, the Earth, down; the bus is as wide on the page as it is
 *   deep. Any other mount is drawn as it was, +X, the flight, to the right,
 *   and so are the teaching designs of before, which held lessons open on.
 * - THE WINGS are as many as the satellite has: one on GOES-16 (its data book)
 *   and on Sentinel-2 (its mount's source), two on Thaicom 8 and on Galileo,
 *   and two where nothing is said. All together they have the design's area at
 *   the picture's scale, within 1 % (the picture rounds to a tenth of a pixel).
 *   One wing stands on one side, two on both.
 * - THE PANELS of a wing are as printed: four for Thaicom 8, five for GOES-16.
 * - Nothing is drawn outside the picture, in either pose.
 *
 * Vitest runs in `node`, so the few calls the drawing makes on the DOM are
 * answered by the small stand-in below; the bench itself is in the browser
 * journeys r3-bench-drawings and satellite-marks.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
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

/**
 * The deployed wings' boxes: rectangles that share a side of the bus are one
 * wing, however its panels are drawn. One across the bus is on its face (`middle`).
 */
function wings(root: Shape): { left: Shape[]; middle: Shape[]; right: Shape[] } {
  const b = bus(root), parts = root.find('sd-wing'), mid = b.x + b.width / 2;
  return { left: parts.filter((w) => w.num('x') + w.num('width') < mid), middle: parts.filter((w) => w.num('x') < mid && w.num('x') + w.num('width') > mid), right: parts.filter((w) => w.num('x') > mid) };
}
const area = (parts: Shape[]): number => parts.reduce((sum, w) => sum + w.num('width') * w.num('height'), 0);

const WINGED = [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES].filter((t) => ['tracking', 'oneAxis', 'sunSide'].includes(t.design.power.mount)).map((t) => t.id);
/** What the satellites' own sources say; the others have as many as their template says, or two. */
const WINGS: Record<string, number> = { goes16: 1, sentinel2: 1, thaicom8: 2, galileo: 2 };
/** Seen along the flight: the array turns, and the satellite is not one of the teaching designs of before with the body turning too. */
const along = (id: string, mount: string): boolean => mount === 'oneAxis' || (mount === 'tracking' && SATELLITE_TEMPLATES.some((t) => t.id === id));
const wingsOf = (id: string): number => WINGS[id] ?? ([...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES].find((t) => t.id === id) as { wings?: number }).wings ?? 2;

describe('the wings in the satellite\'s picture', () => {
  it('stand at right angles to the flight where the array turns, and along it elsewhere', () => {
    for (const id of WINGED) {
      const d = design(id);
      expect(axes(picture(d)), id).toEqual({ right: along(id, d.power.mount) ? '+Y' : '+X', down: '+Z' });
    }
    // Thaicom 8 and GOES-16 are the ones it was wrong of
    expect([design('thaicom8').power.mount, design('goes16').power.mount]).toEqual(['oneAxis', 'oneAxis']);
  });

  it('turn with the mount the student picks, the bus with them', () => {
    // three edges of different lengths, so the page's width says which way it is seen
    const base = design('thaicom8');
    const d: SatelliteDesign = { ...base, bus: { ...base.bus, size: { width: 1, height: 1.5, depth: 2 } } };
    const seen = (mount: string): [string, number] => {
      const root = picture(withChoice(d, 'mount', mount)), b = bus(root);
      return [axes(root).right, Number(((b.width / b.height) * 1.5).toFixed(2))];
    };
    for (const mount of ['oneAxis', 'tracking']) expect(seen(mount), mount).toEqual(['+Y', 2]);
    for (const mount of ['sunSide', 'body', 'spinner', 'zenith']) expect(seen(mount), mount).toEqual(['+X', 1]);
  });

  it('are as many as the satellite has, with the area the design gives them together', () => {
    for (const id of WINGED) {
      const d = design(id), root = picture(d), { left, middle, right } = wings(root);
      const sides = [left, right].filter((side) => side.length > 0);
      expect(sides, `${id}: wings`).toHaveLength(wingsOf(id));
      // SMAP's three panels are one row, the middle one on a face of its body (ruling R3 of the next round)
      expect(middle, `${id}: on the body`).toHaveLength(id === 'smap' ? 1 : 0);
      const scale = bus(root).height / d.bus.size.height;
      expect(Math.abs(area([...left, ...middle, ...right]) / scale ** 2 / d.power.arrayArea - 1), `${id}: area`).toBeLessThanOrEqual(0.01);
      if (sides.length === 2) expect(Math.abs(area(left) / area(right) - 1), `${id}: two alike`).toBeLessThanOrEqual(0.01);
    }
  });

  it('stay as many when the student gives them another area', () => {
    const d = design('goes16');
    const { left, right } = wings(picture({ ...d, power: { ...d.power, arrayArea: 40 } }));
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
      const out = wings(picture(design(id))), root = picture(design(id), 'stowed'), b = bus(root);
      const folded = root.find('sd-folded');
      const sides = (parts: Shape[]): boolean[] => [parts.some((w) => w.num('x') < b.x), parts.some((w) => w.num('x') > b.x)];
      expect(sides(folded), id).toEqual([out.left.length > 0, out.right.length > 0]);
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
