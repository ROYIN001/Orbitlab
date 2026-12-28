/**
 * Procedural launch vehicle built from the vehicle specification and driven
 * entirely by a `VisualFrame`.
 *
 * The stack is Y-up (+Y = nose) with the base of the first stage at y = 0, so
 * the engine bells hang below the origin and sit inside the launch mount. Paint
 * comes from `liveries.ts` (a canvas texture wrapped once around each stage),
 * engine bells are placed in the real pattern, and every plume, flash and
 * flicker is a function of the frame's mission time.
 */
import * as THREE from 'three';
import type { VehicleSpec, StageSpec, BoosterGroupSpec, SatelliteSpec } from '../types';
import type { BoosterFrame, StageFrame, VisualFrame } from '../physics/frame';
import { interstageHeight, stackLayout } from '../physics/frame';
import { buildSatellite, type SatelliteView } from './satellite';
import { Plume, type PlumeKind } from './plume';
import { bellGeometry, bellTexture, bodyBump, bodyTexture, boosterLivery, engineLayout, ogiveProfile, stageLivery, type EngineLayout, type NozzlePos } from './liveries';
import { clamp01, seedFromString, smoothstep } from './noise';
import { vehicleDataId } from '../data/vehicles';
import { disposeObject } from './dispose';
import type { RigidTelemetry } from '../physics/rigid/telemetry';
import { buildShipFlaps, foldShipFlaps, SHIP_NOSE_FRACTION, tangentOgiveProfile, type FlapVisual } from './ship';
import { VapourCone, vapourStrength } from './vapour';
import {
  AftSkirt, CrewedTop, FrostCoat, R7_BOOSTER_GAP, R7_FLARE, R7_TRUSS_INSIDE, r7BoosterGeometry, r7BoosterTip, r7CoreBase,
  r7CoreProfile, r7CoreTop, r7RudderGeometry, r7TrussGeometry, buildSoyuzMs,
} from './soyuz';
import { retroAttitude, VOSTOK_RETRO_TURN } from './vostok';
import { VOSTOK_CAPSULE } from '../physics/rigid/escape';
import { anatomyFit, anatomyGroup, anatomyMaterials, anatomySpacecraft, type AnatomyFit, type AnatomyModel } from './anatomy';

/** The rocket's model axes onto a rigid body's (+Y along body x), as src/main.ts turns them. */
const TURN_MODEL_TO_BODY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
/** C01: Vostok's drawing in orbit (its module along −Y, render/satellite.ts) end over end into the return's (+Y). */
const TURN_FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);

export interface RocketEnv {
  /** 0 = full day, 1 = night at the vehicle; scales the exhaust's own light */
  night: number;
}

/** Irradiance the exhaust puts on the stack a third of the way up, in daylight. */
const ENGINE_LIGHT_DAY = 0.3;
/** …and at night, where it is the only light the vehicle has. */
const ENGINE_LIGHT_NIGHT = 3.1;
const ENGINE_LIGHT_DECAY = 1.8;

// --- P05: the bending mode drawn on the stack ---------------------------------
/**
 * Real bending is centimetres on a 70 m stack; drawn at this scale it is a
 * visible sway when the loop is healthy and an unmistakable whip when it is not.
 */
export const BENDING_DISPLAY_SCALE = 25;
/** Samples of the mode shape the shader interpolates (telemetry's every fourth beam node). */
const BEND_SAMPLES = 11;
/**
 * The same bend for every rocket material: each vertex, taken into the
 * stack's own frame (+Y the nose, y = 0 the active base), moves sideways by
 * the mode shape at its height times the modal coordinates.
 */
const BEND_VERTEX = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
vec4 bendWorld = modelMatrix * mvPosition;
if ( uBendAmp.x != 0.0 || uBendAmp.y != 0.0 ) {
vec4 bendLocal = uBendInverse * bendWorld;
float u = clamp( ( bendLocal.y - uBendY0 ) / uBendDy, 0.0, ${BEND_SAMPLES - 1}.0 );
int i = int( min( floor( u ), ${BEND_SAMPLES - 2}.0 ) );
float phi = mix( uBendShape[ i ], uBendShape[ i + 1 ], u - float( i ) );
bendLocal.x += uBendAmp.x * phi;
bendLocal.z += uBendAmp.y * phi;
bendWorld = uBendWorld * bendLocal;
}
mvPosition = viewMatrix * bendWorld;
gl_Position = projectionMatrix * mvPosition;
`;

interface BoosterUnit {
  group: THREE.Group;
  plume: Plume;
  vernier: Plume | null;
  glow: THREE.InstancedMesh;
  engines: EngineVisual;
  /** the R-7 strap-on's frosted oxygen tank */
  frost: FrostCoat | null;
  /** its body as this view draws it, hidden when the Anatomy model draws it instead (`mountAnatomy`) */
  own: THREE.Object3D[];
}

interface BoosterSet {
  spec: BoosterGroupSpec;
  units: BoosterUnit[];
  /** cached position in `frame.boosters` (see `boosterFrame`) */
  frameIndex: number;
}

interface StagePart {
  spec: StageSpec;
  index: number;
  group: THREE.Group;
  plume: Plume;
  vernier: Plume | null;
  glow: THREE.InstancedMesh;
  engines: EngineVisual;
  flash: THREE.Mesh;
  /** stacking height including the interstage adapter, m */
  height: number;
  bellLength: number;
  /** engine-bell material, so the nozzle interior can glow with the throttle */
  bellMat: THREE.MeshStandardMaterial;
  /** cached position in `frame.stages` (see `stageFrame`) */
  frameIndex: number;
  boosters: BoosterSet[];
  /** Starship's flaps, folded on the recorded deflections */
  flaps: FlapVisual[];
  /** C01: the Saturn V's S-IC/S-II interstage ring round the S-II's engines, dropped 30 s into its burn */
  ring?: THREE.Mesh;
  /** frost on the oxygen tank (the R-7's Blok A) */
  frost: FrostCoat | null;
  /** Blok I's aft skirt, shed after Blok A has gone */
  skirt: AftSkirt | null;
  /** its body and adapter as this view draws them, hidden when the Anatomy model draws them instead */
  own: THREE.Object3D[];
}

interface EngineVisual {
  bells: THREE.InstancedMesh;
  glow: THREE.InstancedMesh;
  nozzles: NozzlePos[];
  ids: string[];
  rigidApplied: boolean;
}

/** Same chamber ordering as rigid/vehicle-data: mains followed by verniers. */
export function rigidNozzleIds(ownerId: string, shapeId: string, layout: EngineLayout): string[] {
  const soyuz = shapeId === 'blokA' || shapeId === 'blokI' || shapeId === 'blokBVGD';
  return [...layout.nozzles.map((_nozzle, i) => `${ownerId}.${soyuz ? 'main' : 'engine'}.${i}`),
    ...layout.verniers.map((_nozzle, i) => `${ownerId}.vernier.${i}`)];
}

const ENGINE_Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * The bell's front faces are its inside: `bellGeometry`'s profile runs down
 * from the throat, which winds the lathe's triangles to face the axis.
 */
const BELL_INTERIOR = /* glsl */`
#include <map_fragment>
if ( gl_FrontFacing ) diffuseColor.rgb *= vec3( 0.22, 0.2, 0.19 );
`;

/**
 * How deep the panel joints and welds of `bodyBump` read. Bump mapping is a
 * slope trick: this is in the relief map's grey levels per texel, not metres.
 */
const BODY_RELIEF = 2.5;
/** Radial segments of a stage's barrel, nose and adapters: round in a close-up. */
const ROUND = 64;

const GLOW_GEO = new THREE.CircleGeometry(1, 12);
GLOW_GEO.rotateX(Math.PI / 2);
GLOW_GEO.userData.shared = true;

export function plumeKindFor(engine: { solid?: boolean; ispVac: number }, vehicleId: string): PlumeKind {
  if (engine.solid) return 'solid';
  if (engine.ispVac > 400) return 'hydrogen';
  // Proton's engines and the Briz-M's, 316 to 327 s; the RD-191 (337 s) and the RD-0124A burn kerosene
  if (vehicleId === 'protonm' || vehicleId === 'angaraa5') return engine.ispVac < 330 ? 'hypergolic' : 'liquid';
  return 'liquid';
}

/** Grid-fin texture: an open lattice so the fin reads as a grid, not a plate. */
let gridTex: THREE.Texture | null = null;
export function gridFinTexture(): THREE.Texture {
  if (gridTex) return gridTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#2b2b2e';
  g.lineWidth = 6;
  for (let i = 0; i <= 5; i++) {
    const p = (i / 5) * 64;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 64); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(64, p); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;
  gridTex = t;
  return t;
}

export class RocketView {
  readonly group = new THREE.Group();
  readonly spec: VehicleSpec;
  readonly height: number;
  private stages: StagePart[] = [];
  private fairing: THREE.Group | null = null;
  private fairingLength = 0;
  /** a crewed Soyuz's escape tower and fairing fins */
  private crewedTop: CrewedTop | null = null;
  /** the fairing as this view draws it, hidden when the Anatomy model draws it instead */
  private fairingOwn: THREE.Object3D[] = [];
  /** where the Anatomy model's escape tower stands in the fairing's group, m (null: on this view's fairing's nose) */
  private towerY: number | null = null;
  /** V03: the condensation collar through Mach 1, at the fairing's shoulder (or a ship's) */
  private vapour: VapourCone | null = null;
  /** where the collar starts: above the fairing's base, or below the top of the stack */
  private vapourAt: { onFairing: boolean; onPayload?: boolean; y: number } | null = null;
  private readonly humidity: number;
  private readonly crewed: boolean;
  /**
   * The payload's height as the physics knows it (`SatelliteSpec.size`): in a
   * rendezvous the ship's drawing hangs from its base, which the physics puts
   * that far less the probe below its CG (src/physics/sim/rendezvous.ts).
   */
  private readonly payloadHeight: number;
  private satellite: SatelliteView;
  /** C01: Vostok's turn for its retro-fire, mission time s (`VOSTOK_RETRO_TURN`), when it flies home from orbit */
  private readonly retroTurn: { from: number; to: number } | null;
  private readonly turnQ = new THREE.Quaternion();
  private readonly turnInv = new THREE.Quaternion();
  private readonly turnP = new THREE.Vector3();
  private readonly turnCg = new THREE.Vector3();
  private readonly turnR = new THREE.Quaternion();
  private readonly turnPole = new THREE.Vector3();
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  /** a single warm light for the engines: keeping the light count constant
   *  avoids shader recompiles mid-flight */
  private engineLight = new THREE.PointLight(0xffa850, 0, 1, 1.8);
  private tmpMat = new THREE.Matrix4();
  private engineDirection = new THREE.Vector3();
  private enginePosition = new THREE.Vector3();
  private engineScale = new THREE.Vector3();
  private engineQuaternion = new THREE.Quaternion();
  private engineParentInverse = new THREE.Quaternion();

  /**
   * @param opts.humidity the launch site's air, 0–1: how thick the vapour cone is (`SITE_HUMIDITY`)
   * @param opts.deorbit the mission time a return from the orbit starts at (`OrbitSpec.deorbit.time`), s
   */
  constructor(spec: VehicleSpec, sat: SatelliteSpec, opts: { humidity?: number; deorbit?: number } = {}) {
    this.spec = spec;
    this.crewed = !!sat.crewed;
    this.payloadHeight = sat.size?.height ?? 7;
    this.humidity = opts.humidity ?? 0.6;
    const at = opts.deorbit;
    this.retroTurn = sat.descent === 'vostok' && at !== undefined ? { from: at + VOSTOK_RETRO_TURN.from, to: at + VOSTOK_RETRO_TURN.to } : null;
    // One source of truth for the stacking geometry. `stackLayout` already
    // computes both the per-stage height and the diameter of whatever sits on
    // top of each stage; this view used to re-derive the "next non-spacecraft
    // stage, else the fairing, else nothing" rule itself, so the numbers that
    // place the drawn stack and the numbers that anchor the jettisoned
    // hardware (`DebrisFrame.anchor`) came from two copies of the same rule.
    const layout = stackLayout(spec);
    let total = 0;
    for (let i = 0; i < spec.stages.length; i++) {
      const st = spec.stages[i];
      if (st.isSpacecraft) continue;
      const part = this.buildStage(st, i, layout.topDiameter[i], layout.height[i]);
      this.group.add(part.group);
      this.stages.push(part);
      total += part.height;
    }
    if (spec.fairing) {
      this.fairing = this.buildFairing(spec);
      this.fairingLength = spec.fairing.length;
      this.group.add(this.fairing);
      total += spec.fairing.length;
    }
    // the collar forms where the nose's curve meets the cylinder: the fairing's shoulder, or a ship's
    const last = spec.stages[spec.stages.length - 1];
    if (spec.fairing) {
      this.vapour = new VapourCone(spec.fairing.diameter / 2, spec.fairing.diameter * 1.7);
      this.vapourAt = { onFairing: true, y: spec.fairing.length - (spec.fairing.noseLength ?? spec.fairing.length * 0.48) };
    } else if (spec.exposedPayload) {
      // a payload flown in the open: the collar forms at its capsule's shoulder
      const p = spec.exposedPayload;
      this.vapour = new VapourCone(p.diameter / 2, p.diameter * 1.7);
      this.vapourAt = { onFairing: false, onPayload: true, y: p.length - p.noseLength };
    } else if (last && !last.isSpacecraft) {
      this.vapour = new VapourCone(last.diameter / 2, last.diameter * 1.7);
      this.vapourAt = { onFairing: false, y: last.length * SHIP_NOSE_FRACTION };
    }
    if (this.vapour) this.group.add(this.vapour.group);
    // a crewed R-7 carries a Soyuz MS (G07: its shape matters at the station's port)
    this.satellite = sat.kind === 'crew' && spec.stages.some((st) => st.profile === 'r7Core') ? buildSoyuzMs() : buildSatellite(sat);
    this.group.add(this.satellite.group);
    this.group.add(this.engineLight);
    this.height = total;
    this.installBending();
  }

  /** P05: uniforms shared by every patched material of this stack. */
  private readonly bend = {
    uBendWorld: { value: new THREE.Matrix4() }, uBendInverse: { value: new THREE.Matrix4() },
    uBendShape: { value: new Array<number>(BEND_SAMPLES).fill(0) }, uBendY0: { value: 0 }, uBendDy: { value: 1 },
    uBendAmp: { value: new THREE.Vector2() },
  };

  private installBending(): void {
    const patched = new Set<THREE.Material>();
    this.group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (patched.has(material) || !(material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial)) continue;
        patched.add(material);
        // a material may bring a fragment patch of its own (the bells' sooty inside)
        const fragment = material.userData.orbitlabFragment as string | undefined;
        material.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, this.bend);
          shader.vertexShader = `uniform mat4 uBendWorld;\nuniform mat4 uBendInverse;\nuniform float uBendShape[${BEND_SAMPLES}];\n`
            + `uniform float uBendY0;\nuniform float uBendDy;\nuniform vec2 uBendAmp;\n`
            + shader.vertexShader.replace('#include <project_vertex>', BEND_VERTEX);
          if (fragment) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', fragment);
        };
        material.customProgramCacheKey = () => (fragment ? 'orbitlab-bend-bell' : 'orbitlab-bend');
      }
    });
  }

  /** P05: the frame's bending mode and its modal coordinates, onto the uniforms. */
  private updateBending(frame: VisualFrame): void {
    const bending = frame.rigid?.flex?.bending, amp = this.bend.uBendAmp.value;
    if (!bending || bending.shapeX.length !== BEND_SAMPLES || frame.destroyed) { amp.set(0, 0); return; }
    // The group's origin is the active base: body x of the base = CG + render offset.
    const base = frame.rigid!.cgBody.x + frame.rigid!.renderOffsetBody.x;
    this.bend.uBendY0.value = bending.shapeX[0] - base;
    this.bend.uBendDy.value = (bending.shapeX[BEND_SAMPLES - 1] - bending.shapeX[0]) / (BEND_SAMPLES - 1);
    for (let i = 0; i < BEND_SAMPLES; i++) this.bend.uBendShape.value[i] = bending.shapeW[i];
    // Body y is the model's −x, body z its +z (renderToBody).
    amp.set(-bending.modal.y * BENDING_DISPLAY_SCALE, bending.modal.z * BENDING_DISPLAY_SCALE);
    this.group.updateMatrixWorld(true);
    this.bend.uBendWorld.value.copy(this.group.matrixWorld);
    this.bend.uBendInverse.value.copy(this.group.matrixWorld).invert();
  }

  private mat(color: string | number, metal = 0.1, rough = 0.6): THREE.MeshStandardMaterial {
    const key = `${color}|${metal}|${rough}`;
    let m = this.matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), metalness: metal, roughness: rough });
      this.matCache.set(key, m);
      this.materials.push(m);
    }
    return m;
  }

  /** Instanced engine bells plus the matching additive nozzle-glow discs. */
  private engines(parent: THREE.Group, layout: EngineLayout, steel: boolean, ownerId: string, shapeId: string): { glow: THREE.InstancedMesh; bellLength: number; bellMat: THREE.MeshStandardMaterial; engines: EngineVisual } {
    const all = [...layout.nozzles, ...layout.verniers];
    const geo = bellGeometry(1, 1, 20);
    // metalness 0.85 with the sky/sun environment probe: a real bell is bare
    // Inconel or niobium and reads as metal, not as grey plastic
    const bellMat = new THREE.MeshStandardMaterial({ map: bellTexture(), color: steel ? 0xc8ced4 : 0xa2a8ae, metalness: 0.85, roughness: 0.4, side: THREE.DoubleSide, emissive: 0x000000 });
    // The inside of the bell is soot over the hot wall: dark, and dull. Its
    // emissive glow (the throttle, in `update`) stays, so a firing engine
    // still shows its hot throat from below.
    bellMat.userData.orbitlabFragment = BELL_INTERIOR;
    this.materials.push(bellMat);
    const bells = new THREE.InstancedMesh(geo, bellMat, all.length);
    bells.castShadow = true;
    parent.add(bells);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.materials.push(glowMat);
    const glow = new THREE.InstancedMesh(GLOW_GEO, glowMat, all.length);
    glow.visible = false;
    parent.add(glow);
    const engines: EngineVisual = { bells, glow, nozzles: all, ids: rigidNozzleIds(ownerId, shapeId, layout), rigidApplied: false };
    this.placeEngines(engines);
    return { glow, bellLength: Math.max(0, ...all.map((n) => n.len)), bellMat, engines };
  }

  /** The bells and their glow where their nozzles stand, untilted (`updateEngineVisual` tilts them on a rigid flight). */
  private placeEngines(visual: EngineVisual): void {
    for (let i = 0; i < visual.nozzles.length; i++) {
      const n = visual.nozzles[i], y = n.y ?? 0;
      this.tmpMat.makeScale(n.r, n.len, n.r);
      this.tmpMat.setPosition(n.x, y, n.z);
      visual.bells.setMatrixAt(i, this.tmpMat);
      this.tmpMat.makeScale(n.r * 0.95, 1, n.r * 0.95);
      this.tmpMat.setPosition(n.x, y - n.len * 0.98, n.z);
      visual.glow.setMatrixAt(i, this.tmpMat);
    }
    visual.bells.instanceMatrix.needsUpdate = true;
    visual.glow.instanceMatrix.needsUpdate = true;
  }

  /** Actual recorded chamber directions tilt existing instances at their mount.
   * A stopped chamber loses its own glow, including an off-axis engine failure.
   * Legacy frames never touch these matrices unless restoring a prior rigid view. */
  private updateEngineVisual(visual: EngineVisual, rigid: RigidTelemetry | undefined, parentRotation?: THREE.Quaternion): void {
    if (!rigid && !visual.rigidApplied) return;
    if (parentRotation) this.engineParentInverse.copy(parentRotation).invert();
    for (let i = 0; i < visual.nozzles.length; i++) {
      const nozzle = visual.nozzles[i], id = visual.ids[i];
      const direction = rigid?.engineDirectionsBody?.[id];
      if (direction) {
        // Inverse of render→body (y,-x,z); undo the booster ring's local yaw.
        this.engineDirection.set(-direction.y, direction.x, direction.z);
        if (parentRotation) this.engineDirection.applyQuaternion(this.engineParentInverse);
        this.engineDirection.normalize();
        this.engineQuaternion.setFromUnitVectors(ENGINE_Y_AXIS, this.engineDirection);
      } else this.engineQuaternion.identity();
      this.enginePosition.set(nozzle.x, nozzle.y ?? 0, nozzle.z);
      this.engineScale.set(nozzle.r, nozzle.len, nozzle.r);
      this.tmpMat.compose(this.enginePosition, this.engineQuaternion, this.engineScale);
      visual.bells.setMatrixAt(i, this.tmpMat);
      this.enginePosition.set(0, -nozzle.len * 0.98, 0).applyQuaternion(this.engineQuaternion);
      this.enginePosition.x += nozzle.x;
      this.enginePosition.y += nozzle.y ?? 0;
      this.enginePosition.z += nozzle.z;
      const throttle = rigid?.engineThrottles?.[id];
      const glowScale = throttle === undefined ? 1 : Math.sqrt(Math.max(0, throttle));
      this.engineScale.set(nozzle.r * 0.95 * glowScale, glowScale, nozzle.r * 0.95 * glowScale);
      this.tmpMat.compose(this.enginePosition, this.engineQuaternion, this.engineScale);
      visual.glow.setMatrixAt(i, this.tmpMat);
    }
    visual.bells.instanceMatrix.needsUpdate = true;
    visual.glow.instanceMatrix.needsUpdate = true;
    visual.rigidApplied = !!rigid;
  }

  private buildStage(spec: StageSpec, index: number, topDiameter: number | null, stackHeight: number): StagePart {
    const g = new THREE.Group();
    const r = spec.diameter / 2;
    const liv = stageLivery(this.spec, spec);
    const seed = seedFromString(vehicleDataId(this.spec) + spec.id);
    // A top stage flown without a fairing (Starship's ship) carries its payload
    // inside its own nose, so it has to close the stack itself.
    const noseH = !this.spec.fairing && !this.spec.exposedPayload && index === this.spec.stages.length - 1 ? spec.length * SHIP_NOSE_FRACTION : 0;
    const barrel = spec.length - noseH;
    const tex = bodyTexture(liv, spec.diameter, barrel, seed);
    const bump = bodyBump(liv, spec.diameter, barrel, seed);
    this.textures.push(tex, bump);
    // `SceneManager` provides a small procedural sky/ground PMREM probe, so a
    // metallic surface now has something to reflect: bare stainless (Starship,
    // Atlas-family tanks) can run genuinely metallic. Painted stages stay
    // near-dielectric — a 0.12 metalness on white paint is already generous.
    const bodyMat = new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: BODY_RELIEF, metalness: liv.steel ? 0.72 : 0.12, roughness: liv.steel ? 0.34 : 0.62 });
    this.materials.push(bodyMat);
    const r7Core = spec.profile === 'r7Core';
    let frost: FrostCoat | null = null;
    const own: THREE.Object3D[] = [];
    if (r7Core) {
      // Blok A: tapering from the booster tips to its engines, closed at the
      // top a metre short of its length, where the truss begins
      const bodyGeo = new THREE.LatheGeometry(r7CoreProfile(r, spec.length), 40);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      frost = new FrostCoat(bodyGeo, 0.5, 0.9, seed);
      g.add(frost.mesh);
      own.push(body, frost.mesh);
      this.materials.push(frost.material);
      this.textures.push(frost.texture);
    } else {
      // the end caps are bulkheads, not paint: the barrel's canvas smeared
      // across a disc showed its marking as a smudge under the engines
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, barrel, ROUND, 1), [bodyMat, this.mat('#4a4d52', 0.35, 0.75), this.mat('#4a4d52', 0.35, 0.75)]);
      body.position.y = barrel / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      own.push(body);
    }
    if (noseH > 0) {
      // Its own canvas: the lathe's v runs over the nose alone, and the
      // marking and bands belong to the barrel. `LatheGeometry` and
      // `CylinderGeometry` share u, so the heat shield continues onto it.
      const noseLiv = { ...liv, text: undefined, flag: undefined, bands: [], soot: false };
      const noseTex = bodyTexture(noseLiv, spec.diameter, noseH, seed + 0.5);
      const noseBump = bodyBump(noseLiv, spec.diameter, noseH, seed + 0.5);
      this.textures.push(noseTex, noseBump);
      const noseMat = new THREE.MeshStandardMaterial({ map: noseTex, bumpMap: noseBump, bumpScale: BODY_RELIEF, metalness: bodyMat.metalness, roughness: bodyMat.roughness });
      this.materials.push(noseMat);
      const nose = new THREE.Mesh(new THREE.LatheGeometry(tangentOgiveProfile(r, barrel, noseH, 32), ROUND), noseMat);
      nose.castShadow = true;
      g.add(nose);
    }

    // The adapter's own height comes from the same `interstageHeight` that
    // produced `stackHeight` inside `stackLayout`, so the drawn cone and the
    // stacking arithmetic cannot disagree.
    const interH = interstageHeight(spec.diameter, topDiameter);
    if (r7Core && topDiameter !== null && index < this.spec.stages.length - 1) {
      // the open truss Blok I stands on, from inside Blok A's own length up to
      // the next stage's base; its flame is seen through it at staging (a core
      // flown as the last stage, Sputnik's, closes under its nose cone instead)
      const truss = new THREE.Mesh(r7TrussGeometry(r7CoreTop(r), spec.length - R7_TRUSS_INSIDE, spec.length + interH), this.mat('#4a4d52', 0.45, 0.55));
      truss.castShadow = true;
      g.add(truss);
      own.push(truss);
    } else if (interH > 0 && topDiameter !== null) {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(topDiameter / 2, r, interH, ROUND, 1), this.mat(spec.accentColor ?? '#3a3d42', 0.3, 0.55));
      cone.position.y = spec.length + interH / 2;
      cone.castShadow = true;
      g.add(cone);
      own.push(cone);
    } else if (topDiameter !== null) {
      // flush interstage band
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.004, r * 1.004, Math.min(2.5, spec.length * 0.06), ROUND, 1), this.mat(spec.accentColor ?? '#3a3d42', 0.3, 0.55));
      band.position.y = spec.length - Math.min(2.5, spec.length * 0.06) / 2;
      g.add(band);
      own.push(band);
    }

    const layout = engineLayout(spec.id, spec.engine, r, spec.nozzleLength);
    const { glow, bellLength, bellMat, engines } = this.engines(g, layout, !!liv.steel, spec.id, spec.id);

    if (spec.gridFins) this.addGridFins(g, r, spec.length);
    if (spec.legs) this.addLegs(g, r, spec.length);
    let skirt: AftSkirt | null = null;
    if (spec.profile === 'r7Upper') {
      skirt = new AftSkirt(r, 1.2, this.mat(spec.color ?? '#c9c7bd', 0.2, 0.6), spec.jettisons?.find((j) => j.part === 'aftSkirt')?.t);
      g.add(skirt.group);
    }
    let flaps: FlapVisual[] = [];
    if (spec.flaps) {
      const built = buildShipFlaps(spec, noseH, this.mat('#24262a', 0.5, 0.55));
      g.add(built.group);
      flaps = built.flaps;
    }
    if (spec.fins) this.addFins(g, r);

    const kind = plumeKindFor(spec.engine, vehicleDataId(this.spec));
    const plume = new Plume({ radius: layout.clusterRadius, length: Math.max(8, layout.clusterRadius * 13), kind, seed });
    plume.group.position.y = -bellLength;
    g.add(plume.group);
    let vernier: Plume | null = null;
    if (layout.verniers.length) {
      const vr = layout.verniers[0].r;
      vernier = new Plume({ radius: Math.max(0.12, vr * 1.4), length: Math.max(2.5, vr * 16), kind: 'vernier', seed: seed + 0.37 });
      vernier.group.position.y = -layout.verniers[0].len;
      g.add(vernier.group);
    }

    const flashMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.materials.push(flashMat);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(Math.max(1, r), 12, 8), flashMat);
    flash.position.y = -bellLength * 0.6;
    flash.visible = false;
    g.add(flash);

    const boosters: StagePart['boosters'] = [];
    const groups = spec.boosters ?? [];
    for (let k = 0; k < groups.length; k++) {
      const b = groups[k];
      const units: BoosterUnit[] = [];
      const phase = groups.length > 1 ? (Math.PI / (b.count * groups.length)) * (2 * k + 1) : 0;
      // One paint job per booster *group*, shared by its units: baking a
      // 1024×W canvas per strap-on cost Atlas V 551 five near-identical
      // textures and PSLV-XL six, for no visible difference.
      const bodyMat = this.boosterMaterial(b, seed + k * 3.1);
      for (let u = 0; u < b.count; u++) {
        const unit = this.buildBooster(b, seed + k * 3.1 + u * 0.7, bodyMat, `${b.id}.${u}`, u);
        const ang = phase + (u / b.count) * Math.PI * 2;
        // an R-7 strap-on's base hugs Blok A's narrow base, not its widest ring
        const off = r7Core && b.conicalTop ? r7CoreBase(r) + R7_BOOSTER_GAP + b.diameter / 2 : r + b.diameter / 2;
        // B9: the local frame this group is drawn in has basis X = the physics
        // `side2` axis and basis Z = the physics `side` axis (main.ts builds it
        // as makeBasis(cross(dir, side), dir, side)), while
        // Simulation.spawnBoosterDebris lays the same ring out as
        // side·cos(ang) + side2·sin(ang). Mapping cos to X and sin to Z here
        // therefore reflects the ring instead of rotating it — an exact 90°
        // jump for the cardinal four-booster ring Soyuz uses, so the Korolev
        // cross appeared to teleport. Placing cos on Z and sin on X puts the
        // drawn booster exactly where its debris will spawn.
        const local = Math.PI / 2 - ang;
        unit.group.position.set(Math.cos(local) * off, b.baseOffset ?? 0, Math.sin(local) * off);
        unit.group.rotation.y = -local;
        g.add(unit.group);
        units.push(unit);
      }
      boosters.push({ spec: b, units, frameIndex: -1 });
    }

    let ring: THREE.Mesh | undefined;
    if (spec.jettisons?.some((j) => j.part === 'interstage')) {
      const ringH = bellLength + 0.4;
      ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, ringH, ROUND, 1, true), bodyMat);
      ring.position.y = -ringH / 2;
      g.add(ring);
    }
    return { spec, index, group: g, plume, vernier, glow, engines, flash, height: stackHeight, bellLength, bellMat, frameIndex: -1, boosters, flaps, frost, skirt, own,
      ...(ring ? { ring } : {}) };
  }

  /**
   * Resolve this part's entry in `frame.stages`.
   *
   * `captureFrame` walks `sim.vehicle.stages` in construction order and emits
   * every stage whether it is attached or not, so a part's slot is fixed for
   * the whole mission. The index is cached and validated with a single string
   * compare; the linear scan only ever runs on the first frame. Doing this with
   * `Array.prototype.find` instead cost six fresh closures and six scans per
   * rendered frame, and the booster lookup ran once per booster *unit*.
   */
  private stageFrame(frame: VisualFrame, part: StagePart): StageFrame | undefined {
    const hit = frame.stages[part.frameIndex];
    if (hit !== undefined && hit.id === part.spec.id) return hit;
    part.frameIndex = frame.stages.findIndex((s) => s.id === part.spec.id);
    return part.frameIndex >= 0 ? frame.stages[part.frameIndex] : undefined;
  }

  /** As `stageFrame`, for one booster group of one stage. */
  private boosterFrame(frame: VisualFrame, part: StagePart, bg: BoosterSet): BoosterFrame | undefined {
    const hit = frame.boosters[bg.frameIndex];
    if (hit !== undefined && hit.id === bg.spec.id && hit.stageId === part.spec.id) return hit;
    bg.frameIndex = frame.boosters.findIndex((b) => b.id === bg.spec.id && b.stageId === part.spec.id);
    return bg.frameIndex >= 0 ? frame.boosters[bg.frameIndex] : undefined;
  }

  /** Body paint for one booster group, shared by every unit of the group. */
  private boosterMaterial(spec: BoosterGroupSpec, seed: number): THREE.MeshStandardMaterial {
    const liv = boosterLivery(this.spec, spec);
    const tex = bodyTexture(liv, spec.diameter, spec.length, seed);
    const bump = bodyBump(liv, spec.diameter, spec.length, seed);
    this.textures.push(tex, bump);
    const m = new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: BODY_RELIEF, metalness: 0.12, roughness: 0.6 });
    this.materials.push(m);
    return m;
  }

  private buildBooster(spec: BoosterGroupSpec, seed: number, m: THREE.MeshStandardMaterial, ownerId: string, unit = 0): BoosterUnit {
    const g = new THREE.Group();
    const r = spec.diameter / 2;
    let frost: FrostCoat | null = null;
    const own: THREE.Object3D[] = [];
    if (spec.conicalTop) {
      // R-7 strap-on: an oblique cone whose tip leans in to Blok A's widest
      // ring, an air rudder on its outer side and the ball joint at its tip
      const geo = r7BoosterGeometry(r, spec.length, R7_FLARE);
      const body = new THREE.Mesh(geo, m);
      body.castShadow = true;
      g.add(body);
      const metal = this.mat('#8e9296', 0.5, 0.5);
      const rudder = new THREE.Mesh(r7RudderGeometry(r), metal);
      rudder.castShadow = true;
      g.add(rudder);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), metal);
      ball.position.copy(r7BoosterTip(r, spec.length, R7_FLARE));
      g.add(ball);
      frost = new FrostCoat(geo, 0.36, 0.96, seed + unit * 1.7);
      g.add(frost.mesh);
      own.push(body, rudder, ball, frost.mesh);
      this.materials.push(frost.material);
      this.textures.push(frost.texture);
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, spec.length, 48, 1), m);
      body.position.y = spec.length / 2;
      body.castShadow = true;
      g.add(body);
      const topH = r * 1.9;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(r, topH, 48), m);
      nose.position.y = spec.length + topH / 2;
      nose.castShadow = true;
      g.add(nose);
      if (spec.engine.solid) {
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, r * 1.4, 48, 1, true), this.mat('#6d665c', 0.3, 0.7));
        skirt.position.y = r * 0.7;
        g.add(skirt);
      }
    }
    const layout = engineLayout(spec.id, spec.engine, r);
    const { glow, bellLength, engines } = this.engines(g, layout, false, ownerId, spec.id);
    const kind = plumeKindFor(spec.engine, vehicleDataId(this.spec));
    const plume = new Plume({ radius: layout.clusterRadius, length: Math.max(6, layout.clusterRadius * 13), kind, seed: seed + 0.11 });
    plume.group.position.y = -bellLength;
    g.add(plume.group);
    let vernier: Plume | null = null;
    if (layout.verniers.length) {
      const vr = layout.verniers[0].r;
      vernier = new Plume({ radius: Math.max(0.1, vr * 1.4), length: Math.max(2, vr * 15), kind: 'vernier', seed: seed + 0.53 });
      vernier.group.position.y = -layout.verniers[0].len;
      g.add(vernier.group);
    }
    return { group: g, plume, vernier, glow, engines, frost, own };
  }

  private addGridFins(g: THREE.Group, r: number, len: number): void {
    const mat = new THREE.MeshStandardMaterial({ map: gridFinTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5, color: 0x8b8d90 });
    this.materials.push(mat);
    const w = r * 0.95, h = r * 1.15;
    const geo = new THREE.PlaneGeometry(w, h);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(geo, mat);
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      // stowed flat against the body
      fin.position.set(Math.cos(ang) * (r + 0.12), len - h * 0.75, Math.sin(ang) * (r + 0.12));
      fin.rotation.y = -ang + Math.PI / 2;
      g.add(fin);
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.5, h * 0.25, 0.5), this.mat('#303337', 0.5, 0.6));
      hinge.position.set(Math.cos(ang) * (r + 0.2), len - h * 0.12, Math.sin(ang) * (r + 0.2));
      g.add(hinge);
    }
  }

  private addLegs(g: THREE.Group, r: number, len: number): void {
    const mat = this.mat('#1d1f22', 0.4, 0.7);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const legLen = len * 0.28;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.13, r * 0.09, legLen, 8), mat);
      leg.position.set(Math.cos(ang) * (r + r * 0.14), legLen / 2 + r * 0.3, Math.sin(ang) * (r + r * 0.14));
      leg.rotation.z = -Math.cos(ang) * 0.04;
      leg.rotation.x = Math.sin(ang) * 0.04;
      g.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.16, r * 0.16, r * 0.2, 8), mat);
      foot.position.set(Math.cos(ang) * (r + r * 0.14), r * 0.22, Math.sin(ang) * (r + r * 0.14));
      g.add(foot);
    }
  }

  private addFins(g: THREE.Group, r: number): void {
    const mat = this.mat('#3a3d42', 0.3, 0.6);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(r * 0.9, r * 1.6, 0.25), mat);
      fin.position.set(Math.cos(ang) * (r + r * 0.42), r * 1.0, Math.sin(ang) * (r + r * 0.42));
      fin.rotation.y = -ang;
      g.add(fin);
    }
  }

  private buildFairing(spec: VehicleSpec): THREE.Group {
    const g = new THREE.Group();
    const f = spec.fairing!;
    const r = f.diameter / 2;
    const liv = stageLivery(spec, { id: 'fairing', name: 'fairing', dryMass: 0, propellantMass: 0, engine: spec.stages[0].engine, diameter: f.diameter, length: f.length, color: f.color ?? '#eeeeee' });
    liv.base = f.color ?? '#eeeeee';
    liv.bands = [];
    liv.text = undefined;
    // The two half-shells are painted into the surface, not modelled.
    //
    // u = 0.25 and u = 0.75 are the +X and -X meridians (three parametrises both
    // `CylinderGeometry` and `LatheGeometry` as x = r·sin φ, z = r·cos φ with
    // u = φ/2π), which is exactly where `DebrisView` cuts the jettisoned halves:
    // it builds each one over φ ∈ [-π/2, +π/2], so the shells part on the z = 0
    // plane and their edges lie on ±X. The seam therefore ends up on the same
    // two meridians the halves separate along, and — because it is texture, not
    // geometry — it follows the ogive in to the apex instead of protruding
    // through it the way the old flat `BoxGeometry` split line did.
    liv.seams = [0.25, 0.75];
    const tex = bodyTexture(liv, f.diameter, f.length, seedFromString(spec.id + 'fairing'));
    const bump = bodyBump(liv, f.diameter, f.length, seedFromString(spec.id + 'fairing'));
    this.textures.push(tex, bump);
    const m = new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: BODY_RELIEF, metalness: 0.15, roughness: 0.5 });
    this.materials.push(m);
    const cylH = f.length - (f.noseLength ?? f.length * 0.48);
    // a fairing with its own adapter narrows to the stage it stands on
    const adapter = f.adapter ?? 0;
    if (adapter > 0) {
      const below = [...spec.stages].reverse().find((st) => !st.isSpacecraft);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, (below?.diameter ?? f.diameter) / 2, adapter, ROUND, 1), m);
      cone.position.y = adapter / 2;
      cone.castShadow = true;
      g.add(cone);
      this.fairingOwn.push(cone);
    }
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, cylH - adapter, ROUND, 1), m);
    cyl.position.y = adapter + (cylH - adapter) / 2;
    cyl.castShadow = true;
    g.add(cyl);
    const noseH = f.length - cylH;
    const nose = new THREE.Mesh(new THREE.LatheGeometry(ogiveProfile(r, cylH, noseH, 32), ROUND), m);
    nose.castShadow = true;
    g.add(nose);
    this.fairingOwn.push(cyl, nose);
    // A crewed R-7 flies its escape tower on the fairing's nose and the
    // tower's lattice fins folded along the fairing.
    if (this.crewed && spec.escapeSystem === 'soyuz') {
      // the fins are lattices of walls (render/soyuz.ts `gridFinGeometry`), drawn in a plain metal
      this.crewedTop = new CrewedTop(r, f.length, (c, metal, rough) => this.mat(c, metal, rough), this.mat('#9a9da1', 0.6, 0.5));
      g.add(this.crewedTop.tower, this.crewedTop.fins);
    }
    return g;
  }

  /**
   * Draw the vehicle as its Soyuz Anatomy page draws it (render/anatomy.ts):
   * each part of the model in its stage's group, this view's own body of it
   * hidden; the engines, plumes, aft skirt and the tower's motion stay this
   * view's. `spacecraft`: the mission flies the page's spacecraft, drawn in
   * place of this view's. Returns the fit, which the debris draws with too.
   */
  mountAnatomy(model: AnatomyModel, spacecraft: 'soyuz-ms' | 'progress' | null): AnatomyFit {
    const fit = anatomyFit(this.spec, model, !!spacecraft);
    const mats = anatomyMaterials(model);
    this.materials.push(...mats);
    const p = model.parts;
    const swap = (own: THREE.Object3D[], into: THREE.Object3D, drawn: THREE.Object3D) => {
      for (const o of own) o.visible = false;
      into.add(drawn);
    };
    const [blokA, blokI, fregat] = this.stages;
    swap(blokA.own, blokA.group, anatomyGroup(p.core!, mats, fit.core));
    blokA.frost = null;
    for (const unit of blokA.boosters[0].units) {
      swap(unit.own, unit.group, anatomyGroup(p.booster!, mats, fit.booster));
      unit.frost = null;
      // its engines under the model's strap-on (`AnatomyFit.boosterEngines`)
      for (const o of [unit.engines.bells, unit.glow, unit.plume.group, unit.vernier?.group]) o?.position.add(new THREE.Vector3(fit.boosterEngines.dx, fit.boosterEngines.dy, 0));
    }
    swap(blokI.own, blokI.group, anatomyGroup(p.stage3!, mats, fit.stage3));
    // its aft bay — the engine's pumps and pipes, the thrust frame, the lowest tank — with the bells moved onto its chambers
    if (p.bay) blokI.group.add(anatomyGroup(p.bay, mats, fit.stage3));
    if (fit.chambers) this.refitChambers(blokI, fit.chambers);
    // the model's own aft skirt (the 2.1b's), shed when the flight sheds its own; else the flight's petals in the model's paint
    if (p.skirt && blokI.skirt) {
      const skirt = new THREE.Group();
      skirt.add(anatomyGroup(p.skirt, mats, fit.stage3));
      blokI.group.add(skirt);
      blokI.skirt.coverWith(skirt);
    } else if (blokI.skirt) {
      const paint = model.materials.find((m) => m.name === 'rocket-gray-green');
      if (paint) {
        const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(paint.color), roughness: paint.roughness, metalness: paint.metalness, side: THREE.DoubleSide });
        this.materials.push(mat);
        blokI.skirt.repaint(mat);
      }
    }
    if (fregat && fit.fregat) swap(fregat.own, fregat.group, anatomyGroup(p.fregat!, mats, fit.fregat));
    // Fregat's bell, glow and flame on the model's S5.92 chamber, which the model drops 1.4 m below the stage's base
    if (fregat && fit.fregatChambers) this.refitChambers(fregat, fit.fregatChambers);
    if (this.fairing) {
      swap(this.fairingOwn, this.fairing, anatomyGroup(p['fairing-left']!, mats, fit.fairing));
      this.fairing.add(anatomyGroup(p['fairing-right']!, mats, fit.fairing));
      // the camera's framing and the Mach-1 collar follow the model's fairing
      this.fairingLength = fit.fairingTop;
      if (this.vapourAt?.onFairing) this.vapourAt.y = fit.fairingShoulder;
    }
    if (this.crewedTop && fit.tower) {
      this.crewedTop.replaceShape(anatomyGroup(p.escape!, mats, fit.tower.placement), fit.tower.jets);
      this.towerY = fit.tower.y;
    }
    if (spacecraft && fit.payload) {
      const ship = anatomySpacecraft(model, fit, mats, spacecraft);
      this.group.remove(this.satellite.group);
      disposeObject(this.satellite.group);
      this.satellite = ship;
      this.group.add(ship.group);
    } else if (fit.satelliteSeat !== null) this.satellite.seat = fit.satelliteSeat;
    this.installBending();
    return fit;
  }

  /**
   * A stage's bells, glow and plumes moved onto the model's chambers
   * (`AnatomyFit.chambers`): each main to the model's main nearest its bearing,
   * each vernier to the nearest vernier, so the physics' chamber ids, gimbals
   * and throttles carry over, and the flames sized to the new bells. A model
   * without verniers (the RD-0124 has none) has the stage's drawn at no size
   * and their plume taken away. Left as they are if the model's chambers are
   * otherwise not as many as the stage's.
   */
  private refitChambers(part: StagePart, chambers: NonNullable<AnatomyFit['chambers']>): void {
    const visual = part.engines;
    const vernier = (i: number) => visual.ids[i].includes('.vernier.');
    const kindOf = (i: number): 'main' | 'vernier' => (vernier(i) ? 'vernier' : 'main');
    const count = (kind: 'main' | 'vernier') => chambers.filter((c) => c.kind === kind).length;
    const noVerniers = count('vernier') === 0;
    if (count('main') !== visual.nozzles.filter((_, i) => kindOf(i) === 'main').length) return;
    if (!noVerniers && count('vernier') !== visual.nozzles.filter((_, i) => vernier(i)).length) return;
    // how far the flame's root reaches beyond the main exits, kept as the stage's own layout has it
    const reach = (list: readonly { x: number; z: number; r: number }[]) => Math.max(...list.map((n) => Math.hypot(n.x, n.z) + n.r));
    const widen = part.plume.radius / reach(visual.nozzles.filter((_, i) => kindOf(i) === 'main'));
    const free = [...chambers];
    const bearing = (x: number, z: number) => Math.atan2(z, x);
    const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    visual.nozzles = visual.nozzles.map((n, i) => {
      if (noVerniers && vernier(i)) return { ...n, r: 0, len: 0 };
      const own = bearing(n.x, n.z);
      let best = -1;
      for (let k = 0; k < free.length; k++) {
        if (free[k].kind !== kindOf(i)) continue;
        if (best < 0 || apart(bearing(free[k].x, free[k].z), own) < apart(bearing(free[best].x, free[best].z), own)) best = k;
      }
      const c = free.splice(best, 1)[0];
      return { ...n, x: c.x, z: c.z, r: c.r, len: c.top - c.exit, y: c.top };
    });
    this.placeEngines(visual);
    const exit = (kind: 'main' | 'vernier') => Math.min(...chambers.filter((c) => c.kind === kind).map((c) => c.exit));
    part.bellLength = -exit('main');
    part.plume.group.position.y = exit('main');
    // the flames as wide as these bells (Fregat's S5.92 is 0.35 m at its exit, its stage's own bell 0.84 m), sized as the stack sizes them
    const radius = widen * reach(chambers.filter((c) => c.kind === 'main'));
    part.plume.resize(radius, Math.max(8, radius * 13));
    if (part.vernier && noVerniers) {
      part.vernier.group.removeFromParent();
      part.vernier.dispose();
      part.vernier = null;
    } else if (part.vernier) {
      const vr = chambers.find((c) => c.kind === 'vernier')!.r;
      part.vernier.resize(Math.max(0.12, vr * 1.4), Math.max(2.5, vr * 16));
      part.vernier.group.position.y = exit('vernier');
    }
    part.flash.position.y = -part.bellLength * 0.6;
  }

  /** Lay out the attached parts and animate everything from the frame. */
  update(frame: VisualFrame, env: RocketEnv): void {
    if (frame.destroyed) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.updateBending(frame);
    const t = frame.t;
    const pressure = frame.pressure;
    // the frost, the escape tower and the aft skirt all keep the vehicle's own clock
    const sinceLiftoff = frame.liftoff ? t - Math.max(0, frame.liftoffT ?? 0) : -1;
    const blokA = this.stages[0] ? this.stageFrame(frame, this.stages[0]) : undefined;
    const sinceFirstSep = blokA && !blokA.attached && (blokA.sepTime ?? -1) >= 0 ? t - blokA.sepTime! : -1;
    let y = 0;
    let top = 0;
    for (const part of this.stages) {
      const sf = this.stageFrame(frame, part);
      const attached = !!sf && sf.attached;
      part.group.visible = attached;
      if (!attached || !sf) continue;
      this.updateEngineVisual(part.engines, frame.rigid);
      if (part.flaps.length) foldShipFlaps(part.flaps, frame.rigid);
      part.frost?.update(sinceLiftoff);
      // timed from its stage's own ignition, as the physics drops it, once Blok A has gone
      part.skirt?.update(sinceFirstSep >= 0 && sf.ignited ? t - (sf.ignitionTime ?? t) : -1);
      if (part.ring) part.ring.visible = !frame.jettisoned?.interstage;
      part.group.position.y = y;
      const burning = sf.burning;
      // The *effective* core throttle, not the guidance command: Angara's core
      // is clamped to 30 % while the strap-ons burn, and a 100 % plume hanging
      // off a 30 % engine is exactly the mismatch the reviewer flagged. Frames
      // recorded before the field existed fall back to the command.
      const cmd = sf.effectiveThrottle ?? frame.throttle;
      const thr = burning ? Math.max(0.05, cmd) * (sf.engineFraction ?? 1) : 0;
      part.plume.update(thr, pressure, t);
      part.vernier?.update(burning ? Math.min(1, thr + 0.25) : 0, pressure, t);
      part.glow.visible = thr > 0.02;
      (part.glow.material as THREE.MeshBasicMaterial).opacity = thr > 0.02 ? 0.55 + 0.2 * Math.sin(t * 29 + part.index) : 0;
      // hot nozzle: the bell interior brightens with the throttle
      part.bellMat.emissive.setRGB(0.28 * thr, 0.085 * thr, 0.022 * thr);
      // Brief ignition flash. `ignitionTime` is only meaningful once the stage
      // has actually lit — an unlit stage reports 0, which at T+0 would flash
      // the second stage and the spacecraft along with the core.
      const age = sf.ignited ? t - (sf.ignitionTime ?? 0) : 1e9;
      if (age >= 0 && age < 0.75) {
        part.flash.visible = true;
        const k = age / 0.75;
        part.flash.scale.setScalar(1 + k * 4.5);
        (part.flash.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.85;
      } else {
        part.flash.visible = false;
      }
      for (const bg of part.boosters) {
        // one lookup per booster *group*: it does not depend on the unit index
        const bf = this.boosterFrame(frame, part, bg);
        const on = !!bf && bf.attached;
        for (let u = 0; u < bg.units.length; u++) {
          const unit = bg.units[u];
          unit.group.visible = on;
          if (!on || !bf) continue;
          this.updateEngineVisual(unit.engines, frame.rigid, unit.group.quaternion);
          unit.frost?.update(sinceLiftoff);
          // A solid too: its thrust profile, startup and steps are in the
          // recorded level (GEM-63 is at 77 % by burnout). One level for every
          // group of the stage, the strongest. Frames recorded before the
          // field draw a solid at 1, a liquid at the command.
          const bthr = bf.burning ? Math.max(0.05, bf.effectiveThrottle ?? (bg.spec.engine.solid ? 1 : frame.throttle)) : 0;
          unit.plume.update(bthr, pressure, t + u * 0.13);
          unit.vernier?.update(bf.burning ? Math.min(1, bthr + 0.25) : 0, pressure, t + u * 0.13);
          unit.glow.visible = bthr > 0.02;
          (unit.glow.material as THREE.MeshBasicMaterial).opacity = bthr > 0.02 ? 0.6 : 0;
        }
      }
      y += part.height;
      top = y;
    }
    // one warm light at the nozzles of whichever stage is burning
    let lit = 0;
    let litY = 0;
    let litLen = 0;
    let yy = 0;
    for (const part of this.stages) {
      const sf = this.stageFrame(frame, part);
      if (!sf || !sf.attached) continue;
      if (part.plume.length > litLen) { litLen = part.plume.length; litY = yy - part.bellLength; lit = 1; }
      for (const bg of part.boosters) for (const u of bg.units) if (u.plume.length > litLen) { litLen = u.plume.length; litY = yy - part.bellLength; lit = 1; }
      yy += part.height;
    }
    if (lit > 0 && litLen > 0) {
      this.engineLight.position.set(0, litY - litLen * 0.25, 0);
      // Sized against a stated irradiance at a stated distance, instead of a
      // bare "55".
      //
      // A point light in three is in candela: the contribution at distance d is
      // `intensity / d^decay`, so 55 at decay 1.8 put 0.07 on a stage 40 m up —
      // against a sun of 3.3. That is why a night launch showed nothing but the
      // plume: under 4 150 kN of exhaust the vehicle itself was unlit. The
      // reference point is a third of the way up the stack, and the target
      // there runs from a warm hint in daylight to the dominant light source at
      // night, which is what the exhaust really is once the sun is down.
      const ref = Math.max(10, this.height * 0.33);
      const target = ENGINE_LIGHT_DAY + (ENGINE_LIGHT_NIGHT - ENGINE_LIGHT_DAY) * clamp01(env.night);
      this.engineLight.intensity = target * Math.pow(ref, ENGINE_LIGHT_DECAY)
        * Math.max(0.2, frame.throttle) * (0.92 + 0.08 * Math.sin(t * 26));
      // The cutoff window has to clear the whole stack, or three's own
      // `pow2(1 - pow4(d/distance))` term dims the nose to nothing.
      this.engineLight.distance = Math.max(this.height * 2.6, litLen * 3.5);
    } else {
      this.engineLight.intensity = 0;
    }
    if (this.fairing) {
      this.fairing.visible = frame.fairingAttached;
      this.fairing.position.y = top;
      this.crewedTop?.update(sinceLiftoff, this.towerY ?? this.fairingLength);
    }
    if (this.vapour && this.vapourAt) {
      const on = this.vapourAt.onFairing ? frame.fairingAttached : this.vapourAt.onPayload ? !frame.payloadSeparated : true;
      const strength = on && frame.liftoff && !frame.abort && frame.thrust > 0 ? vapourStrength(frame.mach, frame.altitude, this.humidity) : 0;
      this.vapour.group.position.y = this.vapourAt.onFairing || this.vapourAt.onPayload ? top + this.vapourAt.y : top - this.vapourAt.y;
      this.vapour.update(strength, t, env.night);
    }
    // payload
    const satG = this.satellite.group;
    const sepT = frame.payloadSepT ?? -1;
    if (frame.payloadSeparated) {
      // The spacecraft is now the tracked object, so its base sits on the
      // origin; the stage it came off is drawn *below* the origin
      // (DebrisFrame.anchor), so the two abut at the separation plane and then
      // drift apart instead of occupying the same 15 m of space.
      // (C01: Apollo's drawing first, which sets its height: the stack, or Eagle alone)
      this.satellite.setApollo?.(frame.apollo, frame.t, true);
      // Flown to the station, the ship is drawn from the base the rendezvous puts `payloadHeight − probe` below its CG:
      // a drawing of another length (the Anatomy Soyuz MS's 8.0 m, the simulator's own 7.48 m, to the physics' 7) is
      // moved by the difference, so its probe's tip, not its base, is where the physics docks it. Eased in over the
      // 20 s after separation (hours before any docking), so the ship does not step back into the stage it has just left.
      const docking = frame.rigid?.configurationId === 'rendezvous.spacecraft'
        ? (this.payloadHeight - this.satellite.height) * (sepT >= 0 ? smoothstep(sepT, sepT + 20, t) : 1) : 0;
      satG.position.y = this.satellite.height / 2 + docking;
      if (this.retroTurn) this.turnForRetro(frame);
      const p = sepT >= 0 ? clamp01((t - sepT) / 14) : 1;
      this.satellite.setDeploy(p);
      satG.visible = true;
    } else {
      // a payload flown in the open stands on the stage; one in a fairing half a metre up inside it
      satG.position.y = top + this.satellite.height / 2 + (this.spec.exposedPayload ? 0 : this.satellite.seat ?? 0.5);
      if (this.retroTurn) satG.quaternion.identity();
      this.satellite.setDeploy(0);
      this.satellite.setJettisoned?.(frame.jettisoned);
      this.satellite.setApollo?.(frame.apollo, frame.t, false);
      satG.visible = this.spec.exposedPayload ? true : !this.spec.fairing ? false : !frame.fairingAttached;
    }
  }

  /**
   * C01: Vostok turned for its retro-fire (`VOSTOK_RETRO_TURN`): from the attitude the frame flies it in (this
   * group's, which the app has set) to the one the return starts in (`retroAttitude`), the instrument module
   * ahead, and to where the return draws the pair from (render/escape.ts, its model +Y the body's +x): the
   * sphere's pole on the module's side `cgAbove` ahead of the sphere's CG, which is the frame's position (this
   * group's origin, or the rigid body's render offset from it).
   */
  private turnForRetro(frame: VisualFrame): void {
    const satG = this.satellite.group, turn = this.retroTurn!;
    const u = smoothstep(turn.from, turn.to, frame.t);
    if (u <= 0) { satG.quaternion.identity(); return; }
    const q = retroAttitude(frame.r, frame.v);
    this.turnR.set(q.x, q.y, q.z, q.w);
    // the return's model attitude in the world, the satellite's model turned end over end into it, seen from this group
    this.turnInv.copy(this.group.quaternion).invert();
    this.turnQ.copy(this.turnR).multiply(TURN_MODEL_TO_BODY).multiply(TURN_FLIP).premultiply(this.turnInv);
    // the sphere's pole there, cgAbove along the body's +x from the CG (in this group's model axes: body x, y, z
    // are +Y, −X, +Z, so the CG is the render offset's (y, −x, −z) from the origin)
    const o = frame.rigid?.renderOffsetBody;
    this.turnCg.set(o ? o.y : 0, o ? -o.x : 0, o ? -o.z : 0);
    this.turnP.set(VOSTOK_CAPSULE.cgAbove, 0, 0).applyQuaternion(this.turnR).applyQuaternion(this.turnInv).add(this.turnCg);
    // less the pole's own place on the turned satellite: where the satellite's centre goes
    this.turnPole.set(0, this.satellite.junctionY ?? 0, 0).applyQuaternion(this.turnQ);
    this.turnP.sub(this.turnPole);
    satG.quaternion.identity().slerp(this.turnQ, u);
    satG.position.lerp(this.turnP, u);
  }

  /** Approximate current stack height (for camera framing), m. */
  currentHeight(frame: VisualFrame): number {
    let h = 0;
    for (const part of this.stages) {
      const sf = this.stageFrame(frame, part);
      if (sf && sf.attached) h += part.height;
    }
    if (frame.fairingAttached) h += this.fairingLength;
    else h += this.satellite.height;
    return Math.max(3, h);
  }

  /** Radius of the widest attached component, m. */
  currentRadius(frame: VisualFrame): number {
    let r = 1;
    for (const part of this.stages) {
      const sf = this.stageFrame(frame, part);
      if (!sf || !sf.attached) continue;
      r = Math.max(r, part.spec.diameter / 2);
      for (const bg of part.boosters) {
        const bf = this.boosterFrame(frame, part, bg);
        if (bf && bf.attached) r = Math.max(r, part.spec.diameter / 2 + bg.spec.diameter);
      }
    }
    if (frame.fairingAttached && this.spec.fairing) r = Math.max(r, this.spec.fairing.diameter / 2);
    return r;
  }

  dispose(): void {
    for (const p of this.stages) {
      p.plume.dispose();
      p.vernier?.dispose();
      for (const bg of p.boosters) for (const u of bg.units) { u.plume.dispose(); u.vernier?.dispose(); }
    }
    this.crewedTop?.dispose();
    this.vapour?.dispose();
    for (const t of this.textures) t.dispose();
    for (const m of this.materials) m.dispose();
    disposeObject(this.group);
    this.stages = [];
  }
}
