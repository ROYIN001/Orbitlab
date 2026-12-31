/**
 * What the last mending of the satellite designer may not move (S20 Phase 5,
 * the owner's "go on mending" of 31 December 2026): every figure of the
 * satellites a design starts from but Thaicom 8's packing and payload load,
 * and every design a browser or a file already keeps.
 *
 * tests/fixtures/satellites/kept-dd9cfbb0.json was written by the code before
 * that work, and is not written again when this fails.
 *
 * Bounds, written before the first run:
 * - a template as a new design is the kept one, field by field, exactly. Only
 *   Thaicom 8's `power.Id` and `power.payloadW` may differ, and they do:
 *   4100 W, and an I_d that grew as its packing did, 0.89 over 0.74;
 * - every figure worked out from it is the kept one within 1e-9 of itself (the
 *   fixture has twelve digits). Of Thaicom 8 only what the load and I_d enter
 *   may differ (`FOLLOWS`), and each by what they make of it: the load by the
 *   1000 W beside it, the array's power by the packing, the need by the load
 *   over the path's 0.85, and the battery by the load;
 * - a kept draft and an exported file come back as they were written: the same
 *   design, an emptied box still empty, the same record, name and date, and
 *   the figures of that day. A Thaicom 8 kept with 3200 W keeps its 3200 W and
 *   its own I_d.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import KEPT from './fixtures/satellites/kept-dd9cfbb0.json';
import { EARLIER_TEMPLATES, SATELLITE_TEMPLATES } from '../src/data/satellite-templates';
import { SATELLITE_DRAFT_KEY, designFigures, designFromTemplate, restoreKeptSatellite } from '../src/design/satellite-model';
import { satelliteDesignProblems } from '../src/config/satellite-design';
import { parseDesignDocument, readDesignFileText } from '../src/design/design-store';
import { satelliteDrawing } from '../src/design/satellite-drawing';
import { SatelliteWorkspace } from '../src/ui/build/satellite-workspace';
import type { SatelliteDesign } from '../src/design/satellite-spec';

type Flat = Record<string, number | string | boolean | null>;
const designs = KEPT.designs as unknown as Record<string, SatelliteDesign>;
const figures = KEPT.figures as unknown as Record<string, Flat>;
const drafts = KEPT.drafts as Record<string, string>;
const files = KEPT.files as Record<string, string>;

/** Every figure by its path, without its unit. */
function flat(v: unknown, at = '', into: Flat = {}): Flat {
  if (v !== null && typeof v === 'object' && 'value' in v && 'unit' in v) into[at] = v.value as number;
  else if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) flat(x, at ? `${at}.${k}` : k, into);
  else into[at] = v as Flat[string];
  return into;
}

/** The figures of `design` that are not the kept ones of `id`, by path. */
function moved(design: SatelliteDesign, id: string): string[] {
  const now = flat(designFigures(design, KEPT.jd));
  return Object.entries(figures[id]).filter(([path, was]) => {
    const is = now[path];
    return typeof was === 'number' && typeof is === 'number' ? Math.abs(is - was) > 1e-9 * Math.max(Math.abs(was), 1e-30) : is !== was;
  }).map(([path]) => path);
}

const fresh = (id: string): SatelliteDesign => designFromTemplate(id, `s-${id}`, `Kept ${id}`);
const OTHERS = [...SATELLITE_TEMPLATES, ...EARLIER_TEMPLATES].map((t) => t.id).filter((id) => id !== 'thaicom8');

/** What Thaicom 8's load and its I_d enter. */
const FOLLOWS = ['load', 'eclipseLoad', 'required', 'pBol', 'pEol', 'areaNeeded', 'eolPower', 'margin', 'batteryNeeded', 'depth'].map((k) => `power.${k}`);

describe('the satellites a design starts from, as they were on 31 December 2026', () => {
  it('are the same fourteen', () => {
    expect(Object.keys(designs).sort()).toEqual([...OTHERS, 'thaicom8'].sort());
  });

  it('keep every figure they are made of, and every figure worked out from them, but for Thaicom 8', () => {
    for (const id of OTHERS) {
      expect(fresh(id), id).toEqual(designs[id]);
      expect(moved(fresh(id), id), id).toEqual([]);
    }
  }, 120_000);

  it('move of Thaicom 8 its packing and its payload\'s load, and nothing that does not follow from them', () => {
    const now = fresh('thaicom8'), was = designs.thaicom8;
    expect({ ...now, power: { ...now.power, payloadW: was.power.payloadW, Id: was.power.Id } }).toEqual(was);
    expect(now.power.payloadW).toBe(4100);
    expect(now.power.Id / was.power.Id).toBeCloseTo(0.89 / 0.74, 9);

    expect(moved(now, 'thaicom8').sort()).toEqual([...FOLLOWS].sort());
    const is = flat(designFigures(now, KEPT.jd)), kept = figures.thaicom8;
    const grew = (path: string): number => (is[path] as number) / (kept[path] as number);
    for (const path of ['power.load', 'power.eclipseLoad', 'power.required', 'power.batteryNeeded', 'power.depth']) expect(grew(path), path).toBeCloseTo(5100 / 4200, 9);
    for (const path of ['power.pBol', 'power.pEol', 'power.eolPower']) expect(grew(path), path).toBeCloseTo(0.89 / 0.74, 9);
    expect(grew('power.areaNeeded')).toBeCloseTo(5100 / 4200 / (0.89 / 0.74), 9);
    expect(is['power.margin'] as number).toBeCloseTo((is['power.eolPower'] as number) / (is['power.required'] as number) - 1, 9);
    // the array and the battery both carry it, and the array would not carry the next hundred watts
    expect(is['power.margin']).toBeGreaterThan(0);
    expect(is['power.margin']).toBeLessThan(5200 / 5100 - 1);
    expect(is['power.depth']).toBeLessThan(0.8);
  }, 60_000);
});

describe('designs kept before the change', () => {
  const kv = new Map<string, string>();
  beforeEach(() => {
    kv.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => { kv.set(k, v); }, removeItem: (k: string) => { kv.delete(k); } });
    vi.stubGlobal('addEventListener', () => {});
    return () => { vi.unstubAllGlobals(); };
  });

  it('come back from this browser as they were left, and give the figures they gave', () => {
    for (const [id, text] of Object.entries(drafts)) {
      if (id === 'changed') continue;
      const draft = restoreKeptSatellite(text);
      expect(draft, id).toEqual({ design: designs[id], recordId: null, defaultName: `Kept ${id}`, date: '2026-10-01' });
      expect(moved(draft!.design, id), id).toEqual([]);
      expect(satelliteDrawing(draft!.design).ok, id).toBe(true);
    }
    // Thaicom 8 as it was, with the load and the I_d of that day
    expect(restoreKeptSatellite(drafts.thaicom8)!.design.power).toMatchObject({ payloadW: 3200, Id: designs.thaicom8.power.Id });
  }, 120_000);

  it('come back with the student\'s own numbers, and with an empty box still empty', () => {
    const { design, recordId, date } = restoreKeptSatellite(drafts.changed)!;
    expect([recordId, date]).toEqual(['d1', '2026-10-01']);
    expect(design.power).toMatchObject({ payloadW: 3200, arrayArea: 33.5, Id: designs.thaicom8.power.Id });
    expect(design.lifeYears).toBe(12);
    expect(design.comms.txPowerW).toBeNaN();
    expect(satelliteDesignProblems(design).map((i) => i.path)).toEqual(['comms.txPowerW']);
  });

  it('are on the desk when the page opens', () => {
    for (const id of ['thaicom8', 'theos2', 'smap']) {
      kv.set(SATELLITE_DRAFT_KEY, drafts[id]);
      const ws = new SatelliteWorkspace();
      expect(ws.design, id).toEqual(designs[id]);
      expect(ws.date, id).toBe('2026-10-01');
      expect(ws.worked().issues, id).toEqual([]);
    }
  }, 60_000);

  it('open from a file as they were written', () => {
    for (const [id, text] of Object.entries(files)) {
      const { input, issues } = parseDesignDocument(readDesignFileText(text));
      expect(issues, id).toEqual([]);
      expect(input, id).toMatchObject({ kind: 'satellite', name: `Kept ${id}` });
      expect(input!.design, id).toEqual(designs[id]);
    }
  });
});
