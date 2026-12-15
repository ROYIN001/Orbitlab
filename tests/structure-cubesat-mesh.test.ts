import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { cubeParts, type CubeSatDesign } from '../src/structure/cubesat';
import { cubeMeshes } from '../src/render/structure-cubesat';
import type { ViewerMesh } from '../src/render/structure-viewer';

const designs: CubeSatDesign[] = [
  { battery: 'small', payload: 'radio' }, { battery: 'large', payload: 'radio' },
  { battery: 'small', payload: 'camera' }, { battery: 'large', payload: 'camera' },
];
const tolerance = 1e-7; // Float32 storage, in metres.
const dispose = (meshes: readonly ViewerMesh[]) => meshes.forEach(mesh => mesh.geometry.dispose());
const bounds = (meshes: readonly ViewerMesh[], unit: string): THREE.Box3 => {
  const box = new THREE.Box3();
  for (const mesh of meshes) if (mesh.unit === unit) box.union(mesh.geometry.boundingBox!);
  return box;
};
const vertexCount = (meshes: readonly ViewerMesh[], unit: string): number => meshes
  .filter(mesh => mesh.unit === unit).reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count, 0);

function assertProtocol(meshes: readonly ViewerMesh[], design: CubeSatDesign): void {
  const parts = cubeParts(design);
  expect(new Set(meshes.map(mesh => mesh.unit))).toEqual(new Set(parts.map(part => part.id)));
  expect(parts).toHaveLength(9);
  for (const part of parts) {
    const group = meshes.filter(mesh => mesh.unit === part.id);
    // One draw per used finish, rather than one per bolt, pin, cell or busbar.
    expect(group.length).toBeLessThanOrEqual(7);
    const declared = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...part.position), new THREE.Vector3(...part.size));
    expect(declared.expandByScalar(tolerance).containsBox(bounds(meshes, part.id)), part.id).toBe(true);
    for (const mesh of group) {
      expect(mesh.layer).toBe('body');
      expect(mesh.metalness).toBeGreaterThanOrEqual(0);
      expect(mesh.metalness).toBeLessThanOrEqual(1);
      expect(mesh.roughness).toBeGreaterThan(0);
      expect(mesh.roughness).toBeLessThanOrEqual(1);
      const g = mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal');
      const tint = g.getAttribute('tint'), item = g.getAttribute('item');
      expect(g.index).toBeNull();
      expect(p.count % 3).toBe(0);
      expect(n.count).toBe(p.count);
      expect(tint.count).toBe(p.count);
      expect(tint.normalized).toBe(true);
      expect(tint.array).toBeInstanceOf(Uint8Array);
      expect(item.count).toBe(p.count);
      expect(item.array).toBeInstanceOf(Uint16Array);
      expect(g.boundingSphere!.radius).toBeGreaterThan(0);
      for (let i = 0; i < p.count; i++) {
        expect(item.getX(i)).toBe(parts.indexOf(part));
        expect(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))).toBe(true);
        expect(new THREE.Vector3().fromBufferAttribute(n, i).length()).toBeCloseTo(1, 5);
      }
    }
  }
}

describe('reviewed CubeSat geometry in the Structure viewer protocol', () => {
  it.each(designs)('packs all nine bounded, selectable parts for $battery / $payload', design => {
    const meshes = cubeMeshes(cubeParts(design), design);
    try { assertProtocol(meshes, design); } finally { dispose(meshes); }
  });

  it.each(designs)('keeps actual triangles clear of other components for $battery / $payload', design => {
    const parts = cubeParts(design), meshes = cubeMeshes(parts, design);
    try {
      const boxes = new Map(parts.map(part => [part.id, bounds(meshes, part.id).expandByScalar(-tolerance)]));
      const triangle = new THREE.Triangle();
      for (const mesh of meshes) {
        const p = mesh.geometry.getAttribute('position');
        for (const other of parts) {
          if (other.id === mesh.unit || other.id === 'frame') continue;
          const box = boxes.get(other.id)!;
          if (!box.intersectsBox(mesh.geometry.boundingBox!)) continue;
          for (let i = 0; i < p.count; i += 3) {
            triangle.a.fromBufferAttribute(p, i);
            triangle.b.fromBufferAttribute(p, i + 1);
            triangle.c.fromBufferAttribute(p, i + 2);
            expect(box.intersectsTriangle(triangle), `${mesh.unit} crosses ${other.id}`).toBe(false);
          }
        }
      }
    } finally { dispose(meshes); }
  });

  it('uses the supplied array order for item indices', () => {
    const parts = [...cubeParts(designs[0])].reverse(), meshes = cubeMeshes(parts, designs[0]);
    try {
      for (const mesh of meshes) {
        const items = mesh.geometry.getAttribute('item');
        expect(new Set(items.array)).toEqual(new Set([parts.findIndex(part => part.id === mesh.unit)]));
      }
    } finally { dispose(meshes); }
  });

  it('retains the larger cell stack and a distinct camera lens', () => {
    const reference = cubeMeshes(cubeParts(designs[0]), designs[0]);
    const large = cubeMeshes(cubeParts(designs[1]), designs[1]);
    const camera = cubeMeshes(cubeParts(designs[2]), designs[2]);
    try {
      const height = (meshes: ViewerMesh[], id: string) => bounds(meshes, id).getSize(new THREE.Vector3()).y;
      expect(height(large, 'battery')).toBeGreaterThan(height(reference, 'battery') * 2);
      expect(vertexCount(large, 'battery')).toBeGreaterThan(vertexCount(reference, 'battery'));
      expect(height(camera, 'payload')).toBeGreaterThan(height(reference, 'payload') * 1.2);
      const lensFace = (meshes: ViewerMesh[]) => meshes.filter(mesh => mesh.unit === 'payload' && mesh.roughness === 0.3 && mesh.metalness === 0.4).some(mesh => {
        const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.getAttribute('normal');
        for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.038 && n.getZ(i) > 0.99) return true;
        return false;
      });
      expect(lensFace(camera)).toBe(true);
      expect(lensFace(reference)).toBe(false);
    } finally { [reference, large, camera].forEach(dispose); }
  });

  it('disposes intermediate geometry and transfers each output to its caller', () => {
    const intermediates = new Set<THREE.BufferGeometry>();
    const disposed = new Map<THREE.BufferGeometry, number>();
    const original = THREE.BufferGeometry.prototype.toNonIndexed;
    const soupSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'toNonIndexed').mockImplementation(function(this: THREE.BufferGeometry) {
      const soup = original.call(this);
      intermediates.add(this); intermediates.add(soup);
      return soup;
    });
    const disposeSpy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose').mockImplementation(function(this: THREE.BufferGeometry) {
      disposed.set(this, (disposed.get(this) ?? 0) + 1);
    });
    try {
      const meshes = cubeMeshes(cubeParts(designs[3]), designs[3]);
      for (const intermediate of intermediates) expect(disposed.get(intermediate)).toBe(1);
      for (const mesh of meshes) expect(disposed.has(mesh.geometry)).toBe(false);
      dispose(meshes);
      for (const mesh of meshes) expect(disposed.get(mesh.geometry)).toBe(1);
    } finally { soupSpy.mockRestore(); disposeSpy.mockRestore(); }
  });
});
