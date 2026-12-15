/** Nine selectable assemblies, with one stable item index per row in the parts list. */
import { cubeMeshes } from '../../../render/structure-cubesat';
import {
  CUBE_ASSEMBLY, CUBE_ORDER, CUBE_REFERENCE, CUBE_RELATIONS, cubeFigures, isCubeDesign, type CubeSatDesign,
} from '../../../structure/cubesat';
import { buildTree, partnerOf, relationsOf, ruleFor } from '../../../structure/model';
import { PART_CATEGORIES, CERTAINTIES } from '../../../structure/types';
import { num, tx } from '../text';
import { cubeExperiment, cubeOption } from './cubesat-experiment';
import { provenance, type InfoBlock, type ModelAdapter } from './types';

// Fully separated centres in the opening view's plane (metres). Never alter the mounting coordinates.
const APART: Record<string, [number, number]> = {
  frame: [0, 0], 'mounting-panel': [0, -0.24], computer: [-0.21, -0.15], radio: [0.21, -0.15],
  eps: [-0.21, 0.025], battery: [0.21, 0.035], 'solar-left': [-0.39, 0.02], 'solar-right': [0.39, 0.02], payload: [0, 0.25],
};
const az = Math.atan2(0.9, 1.6), el = Math.atan2(0.6, Math.hypot(0.9, 1.6));
const sources = [
  { title: 'NASA · CubeSat 101', url: 'https://www.nasa.gov/wp-content/uploads/2017/03/nasa_csli_cubesat_101_508.pdf' },
  { title: 'Cal Poly · CubeSat', url: 'https://www.cubesat.org/cubesatinfo' },
];

export function cubeAdapter(): ModelAdapter {
  let design: CubeSatDesign = CUBE_REFERENCE;
  let figures = cubeFigures(design);
  const units = figures.parts.map((p) => p.id);
  const tree = buildTree(figures.parts.map(({ id, category }, i) =>
    ({ id, parent: null, tier: 1, items: [i], unit: id, category, certainty: 'assumed' })), units.length);
  const mounts = units.map((slot, i) => ({ slot, mark: i + 1, name: `cube.place.${slot}` }));
  const index = (id: string) => units.indexOf(id);
  const part = (id: string) => figures.parts[index(id)];
  const name = (id: string) => tx(`cube.unit.${id}`);
  const note = (id: string) => id === 'battery' || id === 'payload' ? cubeOption(design[id]) : '';
  const what = (id: string) => tx(`cube.what.${id}`);
  const panels = ['solar-left', 'solar-right'].map(index);

  return {
    id: 'cubesat', activities: ['explore', 'assemble', 'experiment'],
    spec: CUBE_ASSEMBLY, order: CUBE_ORDER, relations: CUBE_RELATIONS, mounts, units, layers: ['body'],
    offers: { cutaway: false, open: true, deploy: false },
    home: { az, el, margin: 1.2, grid: 0.8, gridY: -0.18 }, opens: { open: 0 },
    ready: () => true, load: async () => {},
    configure(config) {
      const next = isCubeDesign(config.design) ? config.design : CUBE_REFERENCE;
      if (next.battery === design.battery && next.payload === design.payload) return false;
      design = { ...next };
      figures = cubeFigures(design);
      return true;
    },
    setup: () => ({
      itemCount: units.length, units, category: Uint8Array.from(figures.parts, (p) => PART_CATEGORIES.indexOf(p.category)),
      certainty: new Uint8Array(units.length).fill(CERTAINTIES.indexOf('assumed')),
    }),
    meshes: async () => cubeMeshes(figures.parts, design),
    tree: () => tree, name, note,
    place: (slot) => ({ name: tx(`cube.place.${slot}`), mark: index(slot) + 1 }),
    turnWhy: (id) => tx(id.startsWith('solar-') ? 'edu.turn.panel' : 'cube.turn'),
    unitOfItem: (i) => units[i] ?? '', layerOfItem: () => 'body',
    explorePose(id, { explode, open }) {
      const [x, y, z] = part(id).position, [u, v] = APART[id];
      // Slide the fixed panels aside only for inspection. No hinge or extra generation is implied.
      const slide = id.startsWith('solar-') ? Math.sign(x) * 0.11 * open * (1 - explode) : 0;
      return { visible: true, move: [
        (u * Math.cos(az) - v * Math.sin(el) * Math.sin(az) - x) * explode + slide,
        (v * Math.cos(el) - y) * explode,
        (-u * Math.sin(az) - v * Math.sin(el) * Math.cos(az) - z) * explode,
      ] };
    },
    slotPose(id, slot, turn) {
      const from = part(id).position, to = part(slot)?.position ?? from;
      return { visible: true, move: [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
        turns: turn ? [{ axis: id.startsWith('solar-') ? 'y' : 'z', angle: Math.PI, pivot: from }] : [] };
    },
    slotTurn: () => 0, slotAnchor: (slot) => slot === 'frame' ? [0, -0.15, 0] : part(slot)?.position ?? null,
    trayTurn: (id) => id === 'payload' || id.startsWith('solar-') ? 1 : 0,
    sideBox(id) {
      const { position: [x, y], size: [w, h] } = part(id);
      return { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 };
    },
    coverOf: (chosen) => chosen.some((i) => !panels.includes(i)) ? panels.filter((i) => !chosen.includes(i)) : [],
    shell: () => [index('frame'), ...panels], cutaway: () => null,
    joint({ a, b }) {
      const [x, y] = part(a).position;
      return { a: [index(a)], b: [index(b)], at: [x, y, 0] };
    },
    jointName: (r) => tx(r.joint),
    describe(id, depth) {
      const p = id ? part(id) : null;
      const [x, y, z] = (p ?? part('frame')).size;
      const blocks: InfoBlock[] = [{ kind: 'text', tone: 'lead', text: p ? what(p.id) : tx('cube.concept') }];
      if (p && note(p.id)) blocks.push({ kind: 'text', text: note(p.id) });
      if (depth !== 'watch' || !p) blocks.push({ kind: 'facts', rows: [
        { label: tx(p ? 'info.size' : 'cube.frameSize'), value: `${[x, z, y].map((v) => num(v * 1000, 0)).join(' × ')} ${tx('unit.mm')}`, certainty: 'assumed' },
        { label: tx('info.mass'), value: `${num(p?.massKg ?? figures.massKg)} ${tx('unit.kg')}`, certainty: 'assumed' },
        { label: tx('info.power'), value: `${num(p?.powerW ?? figures.demand, 1)} ${tx('unit.W')}`, certainty: 'assumed' },
      ] });
      if (p && depth !== 'watch') blocks.push({ kind: 'heading', text: tx('info.relations') },
        { kind: 'relations', rows: relationsOf(CUBE_RELATIONS, p.id).map((r) => {
          const rule = r.a === p.id && ruleFor(CUBE_ORDER, r.a, r.b);
          return { relation: r.id, other: partnerOf(r, p.id), text: tx(r.joint), why: rule ? tx(rule.why) : undefined, hasJoint: true };
        }) });
      blocks.push(...provenance(tx('info.provenance'), id ?? '', [{ kind: 'text', text: tx('cube.basis') }, { kind: 'sources', rows: sources }]));
      return { title: p ? name(p.id) : tx('model.cubesat'), subtitle: tx('model.cubesat.sub'), path: [], blocks };
    },
    systems: () => [
      { id: 'power', colour: '#f2c14e', ids: ['solar-left', 'solar-right', 'eps', 'battery', 'payload'] },
      { id: 'data', colour: '#6ec8ff', ids: ['payload', 'computer', 'radio'] },
    ].map(({ id, colour, ids }) => ({
      id, colour, group: tx('model.cubesat'), label: tx(`edu.medium.${id}`), text: tx(`cube.path.${id}`),
      confidence: tx('model.cubesat.sub'), limitation: tx('cube.basis'), sources, items: ids.map(index),
      steps: ids.map((u) => ({ label: name(u), text: what(u), schematic: true, items: [index(u)] })),
    })),
    guides: () => [{
      id: 'cubesat-tour', title: tx('model.cubesat'), summary: tx('cube.concept'), mode: 'explore',
      steps: ['frame', 'mounting-panel', 'eps', 'battery', 'payload'].map((select) => ({
        title: name(select), text: what(select), show: { select, view: { open: select === 'frame' ? 0 : 1 }, camera: 'selection' },
      })),
    }],
    search(q, _depth, limit) {
      const term = q.trim().toLowerCase();
      return term ? units.filter((id) => [id, name(id), note(id), what(id)].some((word) =>
        word.toLowerCase().includes(term))).slice(0, limit) : [];
    },
    experiment: cubeExperiment(),
  };
}
