/**
 * R3.3: the satellite on the bench as a schematic drawing, read from the
 * `SatelliteDesign` the figures are worked out from — the same object, the
 * same revision — so the picture and the numbers cannot disagree.
 *
 * What the design gives is drawn to scale: the bus's width and height, the
 * array's area, the dish's diameter, the camera's aperture, and whether it has
 * an engine. What it does not give is a stated assumption, never presented as
 * the factory's drawing (`assumptions`): an array on wings is as tall as the
 * bus, and the dish, the camera and the engine sit on the faces they would
 * point from (the dish and the camera at the Earth, the engine opposite). A
 * body-mounted array is cells on the bus's faces, a spinner's round a
 * cylinder; nothing is drawn that the design says is not there — no array
 * area, no engine, no camera.
 *
 * How many wings, and how many panels in each, the satellite's template says
 * where its sources do; two equal wings where they do not. SMAP's sources count
 * three panels in one flat row, the middle one on a face of the body.
 *
 * The page shows the satellite's side, its flight to the right. An array that
 * turns, whether its body is taken to turn too (`tracking`) or not (`oneAxis`), turns about
 * the axis across the flight, so its wings stand along ±Y: such a satellite is
 * drawn seen along its flight instead. The teaching designs of before S20
 * Phase 5 (`group: 'earlier'`) keep the side view for `tracking`: held lessons
 * open on them, and their picture must not change under a student.
 *
 * DOM-free and dictionary-free (the UI words it), like the satellite model.
 */
import { satelliteTemplateById } from '../data/satellite-templates';
import { hasWings } from './satellite-array';
import type { SatelliteDesign } from './satellite-spec';

/** The parts of the drawing, each the subsystem a bench tab is about. */
export type SatellitePart = 'bus' | 'arrays' | 'antenna' | 'camera' | 'engine';

/** Assumptions the drawing makes where the design gives no figure. */
export type DrawingAssumption =
  | 'wings' // an array as two equal wings, each as tall as the bus: nobody says how many it has
  | 'wingsKnown' // its two wings drawn equal, each as tall as the bus
  | 'wingOne' // its one wing, as tall as the bus, on a side nobody names
  | 'panels' // a wing in the panels its sources count
  | 'panelsFace' // or in as many as lie flat against the side of the bus: the design does not say how many
  | 'panelRow' // three equal panels in a row, as tall as the bus, the middle one on a face of it
  | 'bodyCells' // body-mounted cells on the bus's faces
  | 'topCells' // cells that look straight up: an area as seen from there, on no face the design names
  | 'bodyCellsExceed' // more cell area than the body's sunward faces can hold
  | 'spinner' // cells round a cylinder of the bus's size
  | 'antennaFace' // the dish on the Earth-facing face
  | 'cameraFace' // the camera's aperture on the Earth-facing face
  | 'engineFace' // the engine on the face opposite the Earth
  | 'stowedPanels'; // R3.3: stowed, a wing's panels folded flat against the side of the bus, as thick as `STOWED_PANEL_THICKNESS`

export interface SatelliteDrawing {
  /** 'side': the flight (+X) to the right. 'along': seen along the flight, +Y to the right, for wings that turn. */
  view: 'side' | 'along';
  /** the body's edges, m */
  bus: { width: number; height: number; depth: number };
  /** m, the body's edge across the page: its width, or its depth seen along the flight */
  across: number;
  /** an array on wings: how many, each wing's span and height, m, its area, m², and the panels it unfolds from */
  wings: { count: 1 | 2; span: number; height: number; area: number; panels: number } | null;
  /** a panel of the array on a face of the body, behind it on the page, with a wing at each of its edges: its width, m, and its area, m² */
  facePanel: { width: number; area: number } | null;
  /** body or spinner cells: the area, m² */
  cells: { area: number; mount: 'body' | 'spinner' } | null;
  /** the dish's diameter, m */
  antenna: { diameter: number } | null;
  /** the camera's aperture, m */
  camera: { aperture: number } | null;
  /** the satellite's own engine: thrust, N */
  engine: { thrust: number } | null;
  /** the parts present, in drawing order */
  parts: SatellitePart[];
  assumptions: DrawingAssumption[];
  /** the drawing's extent, m: wings and bus across, dish/camera/engine included down and up; `left`, from its left edge to the body's middle */
  extent: DrawingExtent;
  /**
   * R3.3: the satellite as it rides to orbit, wings folded: each wing's panels
   * (those its sources count, or as many as lie flat against the side of the
   * bus; none where they fold over the panel on the body's face) and the
   * stowed extent. Null without wings: body and spinner cells, the dish, the
   * camera and the engine are drawn the same either way.
   */
  stowed: { panelsPerWing: number; panelThickness: number; extent: DrawingExtent } | null;
}

export interface DrawingExtent { width: number; height: number; left: number }

/** m, a folded panel's thickness as drawn (stated with the stowed assumption; the design gives none) */
export const STOWED_PANEL_THICKNESS = 0.03;
/** the yoke between the body and an open wing, as a share of the body's edge across the page */
export const WING_GAP = 0.08;
/** m, the nozzle drawn on a body `height` × `across`: the design gives its thrust, not its size */
export const nozzleHeight = (height: number, across: number): number => Math.min(height, across) * 0.35;

export type SatelliteDrawingResult =
  | { ok: true; drawing: SatelliteDrawing }
  /** a field the drawing needs is not a usable number (a draft being typed): which ones */
  | { ok: false; invalid: string[] };

const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const nonNegative = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** The drawing of `d`, or which of its fields keep it from being drawn. */
export function satelliteDrawing(d: SatelliteDesign): SatelliteDrawingResult {
  const invalid: string[] = [];
  const { width, height, depth } = d.bus.size;
  if (!positive(width)) invalid.push('bus.size.width');
  if (!positive(height)) invalid.push('bus.size.height');
  if (!positive(depth)) invalid.push('bus.size.depth');
  if (!nonNegative(d.power.arrayArea)) invalid.push('power.arrayArea');
  if (!positive(d.comms.txAntennaD) && d.comms.txAntennaD !== 0) invalid.push('comms.txAntennaD');
  if (d.payload && !positive(d.payload.aperture)) invalid.push('payload.aperture');
  if (d.propulsion && !positive(d.propulsion.thrust)) invalid.push('propulsion.thrust');
  if (invalid.length) return { ok: false, invalid };

  const assumptions: DrawingAssumption[] = [];
  const parts: SatellitePart[] = ['bus'];
  const area = d.power.arrayArea;
  const template = satelliteTemplateById(d.template);
  const turning = d.power.mount === 'oneAxis' || (d.power.mount === 'tracking' && template?.group !== 'earlier');
  const view = area > 0 && turning ? 'along' : 'side';
  // the wings stand on the two faces at the sides of the page: `face` is how wide those are
  const [across, face] = view === 'along' ? [depth, width] : [width, depth];
  let wings: SatelliteDrawing['wings'] = null;
  let facePanel: SatelliteDrawing['facePanel'] = null;
  let cells: SatelliteDrawing['cells'] = null;
  if (area > 0) {
    parts.push('arrays');
    if (d.power.mount === 'sunSide' && template?.panelRow) {
      const panel = area / template.panelRow;
      facePanel = { width: panel / height, area: panel };
      wings = { count: 2, span: panel / height, height, area: panel, panels: 1 };
      assumptions.push('panelRow');
    } else if (hasWings(d.power.mount)) {
      // as tall as the bus: the design gives the area only
      const count = template?.wings ?? 2;
      const span = area / count / height;
      wings = { count, span, height, area: area / count, panels: template?.panels ?? Math.max(1, Math.ceil(span / face - 1e-9)) };
      assumptions.push(count === 1 ? 'wingOne' : template?.wings ? 'wingsKnown' : 'wings', template?.panels ? 'panels' : 'panelsFace');
    } else if (d.power.mount === 'spinner') {
      cells = { area, mount: 'spinner' };
      assumptions.push('spinner');
    } else {
      cells = { area, mount: 'body' };
      // cells on the top face are an area as it looks from straight above, worked out from the power: a CubeSat's may lie on three faces
      const top = d.power.mount === 'zenith';
      assumptions.push(top ? 'topCells' : 'bodyCells');
      // the sunward faces a body-fixed array can cover: the two largest faces' worth
      const faces = [width * height, width * depth, height * depth].sort((a, b) => b - a);
      if (area > faces[0] + faces[1] + (top ? faces[2] : 0) + 1e-9) assumptions.push('bodyCellsExceed');
    }
  }
  const antenna = d.comms.txAntennaD > 0 ? { diameter: d.comms.txAntennaD } : null;
  if (antenna) { parts.push('antenna'); assumptions.push('antennaFace'); }
  const camera = d.payload ? { aperture: d.payload.aperture } : null;
  if (camera) { parts.push('camera'); assumptions.push('cameraFace'); }
  const engine = d.propulsion ? { thrust: d.propulsion.thrust } : null;
  if (engine) { parts.push('engine'); assumptions.push('engineFace'); }

  // below the bus: the dish (as deep as a third of its diameter) or the camera's barrel; above: the nozzle
  const below = Math.max(antenna ? antenna.diameter / 3 : 0, camera ? camera.aperture : 0);
  const above = engine ? nozzleHeight(height, across) : 0;
  /** the extent with `wing` m beside the body, or beside the panel on its face where that is wider: on both its sides, or on the right alone */
  const extent = (wing: number): DrawingExtent => {
    const dish = (antenna?.diameter ?? 0) / 2, body = Math.max(across, facePanel?.width ?? 0) / 2;
    const left = Math.max(body + (wings?.count === 2 ? wing : 0), dish), right = Math.max(body + wing, dish);
    return { width: left + right, height: height + below + above, left };
  };
  let stowed: SatelliteDrawing['stowed'] = null;
  if (wings) {
    const panelsPerWing = facePanel ? 0 : wings.panels;
    stowed = { panelsPerWing, panelThickness: STOWED_PANEL_THICKNESS, extent: extent(panelsPerWing * STOWED_PANEL_THICKNESS) };
    if (!facePanel) assumptions.push('stowedPanels');
  }
  return {
    ok: true,
    drawing: { view, bus: { width, height, depth }, across, wings, facePanel, cells, antenna, camera, engine, parts, assumptions,
      extent: extent(wings ? wings.span + (facePanel ? 0 : WING_GAP * across) : 0), stowed },
  };
}

/** The bench tab that is about each part (src/ui/build/satellite-bench.ts). */
export const PART_TAB: Readonly<Record<SatellitePart, 'power' | 'propulsion' | 'attitude' | 'radio' | 'camera'>> = {
  bus: 'attitude', arrays: 'power', antenna: 'radio', camera: 'camera', engine: 'propulsion',
};
