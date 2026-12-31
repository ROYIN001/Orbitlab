import { describe, expect, it } from 'vitest';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { designFromTemplate } from '../src/design/satellite-model';
import { satelliteDrawing, PART_TAB } from '../src/design/satellite-drawing';
import type { SatelliteDesign } from '../src/design/satellite-spec';

/** The satellites that flew, and the earlier designs that lessons and drafts still use. */
const EVERY = [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES];

const fresh = (id: string): SatelliteDesign => designFromTemplate(id, 'd1', 'Test');
/** One wing where the satellite's sources say one (GOES-16's data book, Sentinel-2's mount); two where nothing is said. */
const wingsOf = (id: string): number => (EVERY.find((t) => t.id === id) as { wings?: number }).wings ?? 2;
/** The panels its maker prints for a wing: Thaicom 8's sheet, GOES-16's data book. */
const PRINTED: Record<string, number> = { thaicom8: 4, goes16: 5 };
/** The satellites whose fixed array is one row of three panels, one of them on a face of the body: SMAP, in JPL's file. */
const ROW = ['smap'];
/** Whether the wings turn, as the satellites' sources say; the teaching designs of before keep their side view. */
const turns = (id: string, mount: string): boolean => mount === 'oneAxis' || (mount === 'tracking' && SATELLITE_TEMPLATES.some((t) => t.id === id));
const draw = (d: SatelliteDesign) => {
  const r = satelliteDrawing(d);
  if (!r.ok) throw new Error(`not drawable: ${r.invalid.join(', ')}`);
  return r.drawing;
};

describe('R3.3 satellite drawing', () => {
  it('draws every template, with the bus and the array area the design gives', () => {
    for (const tpl of EVERY) {
      const d = fresh(tpl.id);
      const g = draw(d);
      expect(g.bus).toEqual(d.bus.size);
      const drawnArea = g.wings ? wingsOf(tpl.id) * g.wings.span * g.wings.height + (g.facePanel?.area ?? 0) : g.cells?.area ?? 0;
      expect(drawnArea).toBeCloseTo(d.power.arrayArea, 9);
      for (const p of g.parts) expect(PART_TAB[p]).toBeTruthy();
    }
  });

  it('draws nothing the design says is not there', () => {
    const d = fresh(SATELLITE_TEMPLATES[0].id);
    const none: SatelliteDesign = { ...d, power: { ...d.power, arrayArea: 0 }, propulsion: null, payload: null, comms: { ...d.comms, txAntennaD: 0 } };
    const g = draw(none);
    expect(g.parts).toEqual(['bus']);
    expect(g.wings).toBeNull(); expect(g.cells).toBeNull(); expect(g.engine).toBeNull(); expect(g.camera).toBeNull(); expect(g.antenna).toBeNull();
    expect(g.assumptions).toEqual([]);
  });

  it('tells tracking wings, body cells and a spinner apart, and labels each as an assumption', () => {
    const d = fresh(SATELLITE_TEMPLATES[0].id);
    const withMount = (mount: SatelliteDesign['power']['mount']) => draw({ ...d, power: { ...d.power, arrayArea: 1.2, mount } });
    const tracking = withMount('tracking'), body = withMount('body'), spin = withMount('spinner');
    expect(tracking.wings).not.toBeNull(); expect(tracking.assumptions).toContain('wings');
    expect(body.wings).toBeNull(); expect(body.cells?.mount).toBe('body'); expect(body.assumptions).toContain('bodyCells');
    expect(spin.cells?.mount).toBe('spinner'); expect(spin.assumptions).toContain('spinner');
  });

  it('flags body cells larger than the body can hold', () => {
    const d = fresh(SATELLITE_TEMPLATES[0].id);
    const { width, height, depth } = d.bus.size;
    const g = draw({ ...d, power: { ...d.power, mount: 'body', arrayArea: 3 * (width * height + width * depth + height * depth) } });
    expect(g.assumptions).toContain('bodyCellsExceed');
  });

  it('says of cells that look straight up that their area is on no face it knows, and does not warn of NAPA-2 as it flew (S20 Phase 5, review)', () => {
    const d = fresh('rtaf-napa2');
    expect(d.power.mount).toBe('zenith');
    const g = draw(d);
    expect(g.assumptions).toContain('topCells');
    expect(g.assumptions).not.toContain('bodyCells');
    expect(g.assumptions).not.toContain('bodyCellsExceed');
    // more than three faces' worth is still told
    const { width, height, depth } = d.bus.size;
    const faces = width * height + width * depth + height * depth;
    expect(draw({ ...d, power: { ...d.power, arrayArea: 1.01 * faces } }).assumptions).toContain('bodyCellsExceed');
    expect(draw({ ...d, power: { ...d.power, arrayArea: 0.99 * faces } }).assumptions).not.toContain('bodyCellsExceed');
  });

  it('refuses a draft with an unusable figure instead of drawing a stale picture', () => {
    const d = fresh(SATELLITE_TEMPLATES[0].id);
    const r = satelliteDrawing({ ...d, bus: { ...d.bus, size: { ...d.bus.size, width: Number.NaN } }, power: { ...d.power, arrayArea: -1 } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.invalid).toEqual(['bus.size.width', 'power.arrayArea']);
  });

  it('a changed dish or aperture changes the drawing with it', () => {
    const d = fresh(SATELLITE_TEMPLATES.find((t) => t.design.payload)!.id);
    const g = draw({ ...d, comms: { ...d.comms, txAntennaD: 1.7 }, payload: { ...d.payload!, aperture: 0.42 } });
    expect(g.antenna?.diameter).toBe(1.7);
    expect(g.camera?.aperture).toBe(0.42);
  });

  it('R3.3 stowed: only wings fold, into the panels printed or into panels as wide as the face they lie on, and the stowed drawing is narrower', () => {
    for (const tpl of EVERY) {
      const g = draw(fresh(tpl.id));
      if (!g.wings) { expect(g.stowed).toBeNull(); expect(g.assumptions).not.toContain('stowedPanels'); continue; }
      const st = g.stowed!;
      // a row folds over its middle panel, on the body's face: nothing is beside the bus
      if (ROW.includes(tpl.id)) { expect([st.panelsPerWing, st.extent.width], tpl.id).toEqual([0, g.facePanel!.width]); expect(g.assumptions).not.toContain('stowedPanels'); continue; }
      // wings along the flight fold on faces as wide as the bus is deep; those that turn stand across it, on faces as wide as the bus is wide
      const { width, depth } = tpl.design.bus.size;
      const face = turns(tpl.id, tpl.design.power.mount) ? width : depth;
      const printed = PRINTED[tpl.id] ?? (tpl as { panels?: number }).panels;
      expect(st.panelsPerWing, tpl.id).toBe(printed ?? Math.max(1, Math.ceil(g.wings.span / face - 1e-9)));
      expect(st.extent.width).toBeLessThanOrEqual(g.extent.width + 1e-9);
      expect(st.extent.height).toBe(g.extent.height);
      expect(g.assumptions).toContain('stowedPanels');
    }
  });

  it('draws wings that turn along the flight, across the page, and the others from the side (S20 Phase 5)', () => {
    for (const tpl of EVERY) {
      const d = fresh(tpl.id);
      const g = draw(d);
      const along = turns(tpl.id, d.power.mount);
      expect(g.view).toBe(along ? 'along' : 'side');
      expect(g.across).toBe(along ? d.bus.size.depth : d.bus.size.width);
    }
    // the mount is the student's to change, and the view goes with it
    const g = draw({ ...fresh('thaicom8'), power: { ...fresh('thaicom8').power, mount: 'body' } });
    expect(g.view).toBe('side');
    expect(g.wings).toBeNull();
  });

  it('draws the wings its sources count, and says so; two where they do not (S20 Phase 5)', () => {
    const counted: Record<string, [number, number]> = { goes16: [1, 5], sentinel2: [1, 3], galileo: [2, 2], thaicom8: [2, 4] };
    for (const [id, [count, panels]] of Object.entries(counted)) {
      const g = draw(fresh(id));
      expect([g.wings!.count, g.wings!.panels], id).toEqual([count, panels]);
      expect(g.assumptions, id).toContain(count === 1 ? 'wingOne' : 'wingsKnown');
      expect(g.assumptions, id).not.toContain('wings');
    }
    const theos = draw(fresh('gistda-theos2'));
    expect(theos.wings!.count).toBe(2);
    expect(theos.assumptions).toContain('wings');
    // one wing stands on the right alone: the body is not in the drawing's middle
    const goes = draw(fresh('goes16'));
    expect(goes.extent.left).toBeLessThan(goes.extent.width / 4);
    expect(theos.extent.left).toBeCloseTo(theos.extent.width / 2, 9);
  });
});
