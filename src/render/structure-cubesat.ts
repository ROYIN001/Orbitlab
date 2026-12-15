/** Reviewed educational 3U geometry, metres, +Y vertical. Each part is one
 * viewer item/unit; positions are baked in, poses belong to the adapter.
 * Primitives are merged per part and finish to keep the draw count bounded.
 */
import * as THREE from 'three';
import type { CubePart, CubeSatDesign } from '../structure/cubesat';
import type { ViewerMesh } from './structure-viewer';

type Triple = [number, number, number];
interface Finish { color: number; metalness: number; roughness: number }
const finish = (color: number, metalness: number, roughness: number): Finish => ({ color, metalness, roughness });
const materials = {
  metal: finish(0xc5b18a, 0.85, 0.35), dark: finish(0x202e3a, 0.65, 0.42),
  board: finish(0x146456, 0.3, 0.52), chip: finish(0x17202b, 0.3, 0.58),
  connector: finish(0xd3b362, 0.75, 0.28), blue: finish(0x203e81, 0.4, 0.3),
  smallCell: finish(0xba7655, 0.45, 0.48), largeCell: finish(0x477cb5, 0.45, 0.48),
};
interface Prim { geometry: THREE.BufferGeometry; finish: Finish; position: THREE.Vector3; rotation: THREE.Euler }
function primitive(parent: Prim[], geometry: THREE.BufferGeometry, finish: Finish, position: Triple): Prim {
  const prim = { geometry, finish, position: new THREE.Vector3(...position), rotation: new THREE.Euler() };
  parent.push(prim);
  return prim;
}
function box(parent: Prim[], finish: Finish, size: Triple, position: Triple): Prim {
  return primitive(parent, new THREE.BoxGeometry(...size), finish, position);
}
function cylinder(parent: Prim[], finish: Finish, radius: number, height: number, position: Triple): Prim {
  return primitive(parent, new THREE.CylinderGeometry(radius, radius, height, 24), finish, position);
}

function partPrimitives(part: CubePart, design: CubeSatDesign): Prim[] {
  const parent: Prim[] = [];
  const screw = (x: number, y: number, z: number) => cylinder(parent, materials.metal, 0.0019, 0.002, [x, y, z]);
  const pcb = (width = 0.078, depth = 0.078) => {
    box(parent, materials.board, [width, 0.002, depth], [0, 0, 0]);
    for (const x of [-0.034, 0.034]) for (const z of [-0.034, 0.034]) screw(x, 0.002, z);
    box(parent, materials.chip, [0.008, 0.008, 0.042], [-0.031, 0.005, 0]);
    for (let i = 0; i < 8; i++) box(parent, materials.connector, [0.001, 0.009, 0.001], [-0.031, 0.007, -0.017 + i * 0.005]);
    for (let i = 0; i < 5; i++) box(parent, materials.metal, [0.009, 0.003, 0.004], [0.019, 0.003, -0.025 + i * 0.012]);
  };
  if (part.id === 'frame') {
    for (const x of [-0.047, 0.047]) for (const z of [-0.047, 0.047]) {
      box(parent, materials.metal, [0.006, 0.3, 0.006], [x, 0, z]);
      for (const y of [-0.146, 0.146]) box(parent, materials.dark, [0.006, 0.004, 0.006], [x, y, z]);
    }
    for (const y of [-0.146, -0.05, 0.05, 0.146]) {
      for (const z of [-0.047, 0.047]) box(parent, materials.metal, [0.094, 0.004, 0.004], [0, y, z]);
      for (const x of [-0.047, 0.047]) box(parent, materials.metal, [0.004, 0.004, 0.094], [x, y, 0]);
    }
    box(parent, materials.dark, [0.087, 0.286, 0.0015], [0, 0, -0.048]);
    for (const z of [-0.046, 0.046]) box(parent, materials.metal, [0.082, 0.002, 0.004], [0, 0.149, z]);
  } else if (part.id === 'mounting-panel') {
    box(parent, materials.metal, [0.087, 0.003, 0.087], [0, -0.0005, 0]);
    for (const x of [-0.034, 0.034]) for (const z of [-0.034, 0.034]) {
      cylinder(parent, materials.connector, 0.003, 0.001, [x, 0.0015, z]);
      cylinder(parent, materials.dark, 0.0011, 0.0004, [x, 0.0022, z]);
    }
    box(parent, materials.dark, [0.038, 0.0005, 0.025], [0, 0.00125, 0]);
  } else if (part.id === 'computer') {
    pcb();
    box(parent, materials.chip, [0.022, 0.005, 0.022], [0.003, 0.004, 0]);
    box(parent, materials.metal, [0.013, 0.004, 0.009], [0.005, 0.004, -0.026]);
    for (let i = 0; i < 3; i++) box(parent, materials.chip, [0.012, 0.003, 0.008], [0.004, 0.003, 0.016 + i * 0.008]);
  } else if (part.id === 'radio') {
    pcb();
    box(parent, materials.metal, [0.045, 0.01, 0.047], [0.002, 0.006, 0]);
    box(parent, materials.dark, [0.04, 0.001, 0.041], [0.002, 0.0115, 0]);
    const aerial = cylinder(parent, materials.connector, 0.0008, 0.008, [0.029, 0.007, 0.028]);
    aerial.rotation.z = -0.45;
    cylinder(parent, materials.connector, 0.003, 0.006, [0.029, 0.004, 0.028]);
  } else if (part.id === 'eps') {
    pcb();
    for (let i = 0; i < 3; i++) {
      cylinder(parent, materials.dark, 0.006, 0.01, [-0.007 + i * 0.016, 0.006, 0.009]);
      box(parent, materials.chip, [0.009, 0.006, 0.017], [-0.007 + i * 0.016, 0.005, -0.018]);
    }
    box(parent, materials.connector, [0.039, 0.007, 0.008], [0.004, 0.004, 0.032]);
  } else if (part.id === 'battery') {
    const large = design.battery === 'large';
    const cell = large ? materials.largeCell : materials.smallCell;
    const batteryHeight = part.size[1];
    box(parent, materials.dark, [0.078, 0.003, 0.077], [0, -batteryHeight / 2 + 0.0015, 0]);
    box(parent, materials.dark, [0.078, batteryHeight, 0.002], [0, 0, -0.0385]);
    for (let layer = 0; layer < (large ? 3 : 1); layer++) for (let i = 0; i < 3; i++) {
      const batteryCell = cylinder(parent, cell, 0.0105, 0.067, [-0.025 + i * 0.025, (large ? -0.024 : 0) + layer * 0.024, 0]);
      batteryCell.rotation.x = Math.PI / 2;
      box(parent, materials.connector, [0.012, 0.004, 0.002], [-0.025 + i * 0.025, (large ? -0.024 : 0) + layer * 0.024, 0.0345]);
    }
    for (const x of [-0.039, 0.039]) box(parent, materials.metal, [0.002, batteryHeight, 0.078], [x, 0, 0]);
  } else if (part.id.startsWith('solar-')) {
    const side = part.id === 'solar-left' ? -1 : 1;
    // All layers and flush fasteners fit the declared 3 mm panel thickness.
    box(parent, materials.metal, [0.001, 0.28, 0.09], [-side * 0.001, 0, 0]);
    box(parent, materials.dark, [0.0005, 0.274, 0.084], [-side * 0.00025, 0, 0]);
    for (let row = 0; row < 8; row++) for (let column = 0; column < 2; column++) {
      const y = -0.119 + row * 0.034, z = -0.021 + column * 0.042;
      box(parent, materials.blue, [0.0009, 0.031, 0.037], [side * 0.00045, y, z]);
      for (const dy of [-0.009, 0, 0.009])
        box(parent, materials.metal, [0.00015, 0.00035, 0.033], [side * 0.000975, y + dy, z]);
    }
    for (const y of [-0.132, 0.132]) for (const z of [-0.04, 0.04]) {
      const fastener = cylinder(parent, materials.connector, 0.0015, 0.0005, [side * 0.00125, y, z]);
      fastener.rotation.z = Math.PI / 2;
    }
  } else if (part.id === 'payload') {
    pcb(0.078, 0.078);
    if (design.payload === 'camera') {
      box(parent, materials.dark, [0.052, 0.031, 0.048], [0, 0.014, 0]);
      const lens = cylinder(parent, materials.metal, 0.018, 0.012, [0, 0.014, 0.031]);
      lens.rotation.x = Math.PI / 2;
      const glass = cylinder(parent, materials.blue, 0.014, 0.001, [0, 0.014, 0.038]);
      glass.rotation.x = Math.PI / 2;
      box(parent, materials.chip, [0.016, 0.003, 0.016], [0, 0.03, 0]);
    } else {
      box(parent, materials.metal, [0.043, 0.016, 0.038], [0, 0.009, 0]);
      box(parent, materials.blue, [0.037, 0.002, 0.031], [0, 0.018, 0]);
      for (const x of [-0.022, 0.022]) {
        const antenna = cylinder(parent, materials.connector, 0.001, 0.022, [x, 0.0125, 0.015]);
        antenna.rotation.z = x < 0 ? 0.55 : -0.55;
      }
    }
  }
  return parent;
}

/** The viewer expects triangle soup, normalized sRGB tint, and a per-vertex
 * item index. Dispose both indexed primitives and their temporary soups here;
 * the returned geometries alone are transferred to the caller.
 */
function merge(prims: readonly Prim[], item: number, part: CubePart): THREE.BufferGeometry {
  const soups: THREE.BufferGeometry[] = [];
  try {
    for (const prim of prims) {
      const transform = new THREE.Matrix4().compose(
        prim.position.clone().add(new THREE.Vector3(...part.position)),
        new THREE.Quaternion().setFromEuler(prim.rotation), new THREE.Vector3(1, 1, 1),
      );
      soups.push(prim.geometry.toNonIndexed().applyMatrix4(transform));
    }
    const count = soups.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
    const pos = new Float32Array(count * 3), normal = new Float32Array(count * 3);
    const tint = new Uint8Array(count * 3), items = new Uint16Array(count);
    const color = new THREE.Color(prims[0].finish.color).convertLinearToSRGB();
    const rgb = [color.r, color.g, color.b].map(value => Math.round(value * 255));
    let at = 0;
    for (const soup of soups) {
      const p = soup.getAttribute('position'), n = soup.getAttribute('normal');
      pos.set(p.array, at * 3);
      normal.set(n.array, at * 3);
      for (let v = 0; v < p.count; v++) tint.set(rgb, (at + v) * 3);
      at += p.count;
    }
    items.fill(item);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('tint', new THREE.BufferAttribute(tint, 3, true));
    geometry.setAttribute('item', new THREE.BufferAttribute(items, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  } finally {
    for (const soup of soups) soup.dispose();
  }
}

export function cubeMeshes(parts: readonly CubePart[], design: CubeSatDesign): ViewerMesh[] {
  const meshes: ViewerMesh[] = [];
  try {
    parts.forEach((part, item) => {
      const prims = partPrimitives(part, design);
      try {
        const groups = new Map<Finish, Prim[]>();
        for (const prim of prims) {
          const group = groups.get(prim.finish) ?? [];
          group.push(prim);
          groups.set(prim.finish, group);
        }
        for (const [finish, group] of groups) meshes.push({
          unit: part.id, layer: 'body', geometry: merge(group, item, part),
          roughness: finish.roughness, metalness: finish.metalness,
        });
      } finally { for (const prim of prims) prim.geometry.dispose(); }
    });
    return meshes;
  } catch (error) {
    for (const mesh of meshes) mesh.geometry.dispose();
    throw error;
  }
}
