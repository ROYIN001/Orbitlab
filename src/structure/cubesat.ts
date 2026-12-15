/**
 * The nine assemblies of the introductory 3U exercise. All dimensions (m),
 * masses (kg), loads (W) and mounting locations are teaching assumptions.
 * The origin is at the centre, +Y along the frame and the camera looks along +Z.
 */
import type { AssemblySpec } from './assembly';
import type { HandoffPreview } from './handoff';
import type { ModelRelation, OrderRule } from './model';
import { balancePower } from './power-balance';
import type { PartCategory } from './types';

export interface CubeSatDesign { battery: 'small' | 'large'; payload: 'radio' | 'camera' }
export const CUBE_REFERENCE: Readonly<CubeSatDesign> = Object.freeze({ battery: 'small', payload: 'radio' });
export function isCubeDesign(raw: unknown): raw is CubeSatDesign {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const { battery, payload } = raw as CubeSatDesign;
  return (battery === 'small' || battery === 'large') && (payload === 'radio' || payload === 'camera');
}

export const CUBE_BATTERIES = {
  small: { massKg: 0.25, capacityWh: 8, height: 0.035 },
  large: { massKg: 0.55, capacityWh: 24, height: 0.075 },
} as const;
export const CUBE_PAYLOADS = {
  radio: { massKg: 0.18, powerW: 1, height: 0.05 },
  camera: { massKg: 0.45, powerW: 12, height: 0.065 },
} as const;
type Triple = [number, number, number];
export interface CubePart {
  id: string; position: Triple; size: Triple; category: PartCategory;
  massKg: number; powerW: number; requires: string[];
}

/** One row per assembly, including the selected variants exactly once. */
export function cubeParts(design: CubeSatDesign): CubePart[] {
  const b = CUBE_BATTERIES[design.battery], p = CUBE_PAYLOADS[design.payload];
  const board = (id: string, y: number, massKg: number, powerW: number, height = 0.025, ...also: string[]): CubePart => ({
    id, position: [0, y, 0], size: [0.08, height, 0.08], category: 'equipment', massKg, powerW, requires: ['mounting-panel', ...also],
  });
  const panel = (id: string, x: number): CubePart => ({
    id, position: [x, 0, 0], size: [0.003, 0.28, 0.09], category: 'wall', massKg: 0.15, powerW: 0, requires: ['frame'],
  });
  return [
    { id: 'frame', position: [0, 0, 0], size: [0.1, 0.3, 0.1], category: 'load', massKg: 0.5, powerW: 0, requires: [] },
    { id: 'mounting-panel', position: [0, -0.135, 0], size: [0.09, 0.005, 0.09], category: 'mount', massKg: 0.12, powerW: 0, requires: ['frame'] },
    board('computer', -0.115, 0.12, 1.5),
    board('radio', -0.085, 0.1, 1.5),
    board('eps', -0.055, 0.12, 1),
    board('battery', 0, b.massKg, 0, b.height, 'eps'),
    panel('solar-left', -0.052), panel('solar-right', 0.052),
    board('payload', 0.095, p.massKg, p.powerW, p.height, 'computer', 'eps'),
  ];
}

const parts = cubeParts(CUBE_REFERENCE);
export const CUBE_ASSEMBLY: AssemblySpec = {
  units: parts.map(({ id, requires }) => ({ id, slots: [id], requires, orientations: id === 'frame' ? 1 : 2 })),
  slots: parts.map(({ id }) => ({ id, reference: id })),
};
export const CUBE_ORDER: OrderRule[] = parts.flatMap(({ id, requires }) =>
  requires.map((after) => ({ unit: id, after, why: `cube.why.${after}` })));
export const CUBE_RELATIONS: ModelRelation[] = CUBE_ORDER.map(({ unit: a, after: b }) => {
  const medium = b === 'computer' ? 'data' : b === 'eps' ? 'power' : 'structure';
  return { id: `${a}/${b}`, a, b, kind: medium === 'structure' ? 'mounts' : 'connects', medium, joint: `cube.joint.${b}` };
});

/** Fixed classroom illumination, independent of the orbit later opened for analysis. */
export const CUBE_CYCLE = Object.freeze({ daylight: 60 * 60, eclipse: 35 * 60, cycles: 2, solarW: 18, efficiency: 0.9 });
export function cubeFigures(design: CubeSatDesign) {
  const parts = cubeParts(design);
  const massKg = parts.reduce((m, p) => m + p.massKg, 0);
  const demand = parts.reduce((w, p) => w + p.powerW, 0);
  const batteryWh = CUBE_BATTERIES[design.battery].capacityWh;
  const { daylight, eclipse, cycles, solarW, efficiency } = CUBE_CYCLE;
  const period = daylight + eclipse;
  const segments = Array.from({ length: cycles }, (_, k) => [
    { t0: k * period, t1: k * period + daylight, sunlit: true, supply: solarW, demand },
    { t0: k * period + daylight, t1: (k + 1) * period, sunlit: false, supply: 0, demand },
  ]).flat();
  const power = balancePower({ segments, period, eclipse, daylight }, {
    array: solarW, bus: solarW, batteryWh, dod: 1, startCharge: 1, chargeEff: efficiency, dischargeEff: efficiency,
  });
  return { parts, massKg, demand, batteryWh, power, unmetWh: power.shortfalls.reduce((sum, f) => sum + f.unmetWh, 0) };
}

/** Body size excludes the two fixed side panels. Drag area is a separate assumption. */
export function cubePreview(name: string, f: ReturnType<typeof cubeFigures>): HandoffPreview {
  const [width, depth, height] = f.parts[0].size;
  return { name, massKg: f.massKg, size: { width, height, depth }, dragArea: 0.035, cd: 2.2, cr: 1.3,
    perigee: 500_000, apogee: 500_000, inclination: 51.6, sso: false };
}
