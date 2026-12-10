/**
 * The launch complex at a site: terrain, pad structures, ground smoke and the
 * exhaust glow on the concrete. Everything is placed in a local ENU frame
 * (X = east, Y = up, Z = south) anchored at the site and re-based on the
 * floating origin every frame.
 */
import * as THREE from 'three';
import type { SiteExtra } from '../data/sites';
import type { VehicleSpec } from '../types';
import type { VisualFrame } from '../physics/frame';
import type { Vec3 } from '../physics/vec3';
import { DEG } from '../physics/constants';
import { ecefFromGeodetic, enuBasis, geodeticFromEcef } from '../astro/base/geodesy';
import { matT, matVec, polarMotion } from '../astro/base/frames';
import { tableEop } from '../orbit/eop-table';
import type { SceneManager } from './scene';
import { buildPad, type PadBuild, type TowerReturn } from './pads';
import { GroundSmoke, PadGlow } from './smoke';
import { disposeObject } from './dispose';
import { clamp01, smoothstep } from './noise';
import { quatRotate } from '../physics/rigid/math';
import { windVelocityENU, type WindScenario } from '../physics/rigid/aero';
import { windScenario } from '../physics/rigid/runtime';
import type { DynamicsConfig } from '../types';
import { exhaustKind } from './exhaust';

/**
 * How high the vehicle's base stands above the pad, m: what a pad's arms and
 * masts react to. A rigid body's state is its centre of mass, 14.5 m up a
 * Soyuz on the pad, so its altitude alone had an R-7's arms open before the
 * engines lit. A pad abort's escape is not the rocket leaving.
 */
function baseHeight(frame: VisualFrame): number {
  if (frame.abort && !frame.liftoff) return 0;
  if (!frame.rigid) return frame.altitudeAGL;
  const off = quatRotate(frame.rigid.attitudeQ, frame.rigid.renderOffsetBody), r = frame.r;
  return frame.altitudeAGL + (off.x * r.x + off.y * r.y + off.z * r.z) / Math.hypot(r.x, r.y, r.z);
}

/**
 * Slant range over which the local terrain patch dissolves into the globe.
 *
 * The patch is 13 km of shaded relief with a 90 km apron ring, drawn on top of
 * a 2048-pixel Blue Marble sphere. Handing over inside a 20 km window put the
 * swap right where the ascent camera lives: for the whole of the 50–140 km
 * stretch the two representations of the same ground were visibly fighting,
 * and then the local one blinked out. Both meshes already carry the Earth's
 * curvature (`curveDrop`), so the honest fix is to make the hand-over long
 * enough that no single frame shows a seam — by 140 km the patch subtends
 * about 5° and there is nothing left in it the globe does not also have.
 */
const TERRAIN_NEAR = 25e3;
const TERRAIN_FAR = 120e3;
/** slant range past which the metre-scale pad structures stop being drawn, m */
const STRUCTURES_FAR = 55e3;
/** a frame with no date takes the vehicle's own place for the pad's when it stands within this of it (the pole's 15 m at most), m */
const PAD_STANDS_WITHIN = 50;

export class LaunchPadView {
  readonly group = new THREE.Group();
  private pad: PadBuild;
  private smoke: GroundSmoke;
  /** slower, larger, fainter second layer of the pad cloud */
  private smokeSlow: GroundSmoke;
  /** V03: the cloud that hangs over the pad for minutes, drifting with the flight's surface wind */
  private smokeLinger: GroundSmoke;
  private drift = new THREE.Vector3();
  private glow: PadGlow;
  private materials: THREE.MeshStandardMaterial[] = [];
  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  /** geometries handed out by the pad builders, disposed with the view */
  private geometries: THREE.BufferGeometry[] = [];
  /** terrain meshes and the base opacity of their materials, for the far fade */
  private terrain: { object: THREE.Object3D; materials: { mat: THREE.Material; base: number }[] }[] = [];
  private terrainFade = -1;
  private tmp = new THREE.Vector3();
  private basis = new THREE.Matrix4();
  private xAxis = new THREE.Vector3();
  private yAxis = new THREE.Vector3();
  private zAxis = new THREE.Vector3();
  /** site position in ECI, recomputed in place every frame (no allocation) */
  private siteVec: Vec3 = { x: 0, y: 0, z: 0 };
  /** the pad, Earth-fixed (ITRF), on the WGS-84 ellipsoid (group (b)) */
  private padFixed: Vec3;
  /** the pad's geodetic latitude, rad: its ground's normal is the ellipsoid's there (D-51) */
  private latRad: number;
  /** the pad as the flight's turn holds it before the angle, `polarMotionᵀ · padFixed`, for the pole last read (xp, yp) */
  private padPole: Vec3;
  private poleKey = [NaN, NaN];
  private siteAltitude: number;
  /** radius used for the shadow frustum, m */
  readonly shadowRadius: number;

  /**
   * @param opts.padId the site's pad (`SiteExtra.pads`); absent, its first
   * @param opts.azimuth the launch azimuth, rad from north: an R-7's launch table turns to it
   * @param opts.dynamics the flight's physics: its wind, if any, carries the cloud
   */
  constructor(site: SiteExtra, vehicle: VehicleSpec, opts: { padId?: string; azimuth?: number; dynamics?: DynamicsConfig } = {}) {
    // the pad where the flight stands it: at its geodetic latitude and its altitude above WGS-84 (plan S20-WL,
    // group (b)), turned as the flight turns it, the pole included (`siteEci`)
    this.padFixed = ecefFromGeodetic(site.latitude * DEG, site.longitude * DEG, site.altitude);
    this.padPole = { ...this.padFixed };
    this.latRad = site.latitude * DEG;
    this.siteAltitude = site.altitude;
    const mat = (color: number, metal = 0.1, rough = 0.7): THREE.MeshStandardMaterial => {
      const key = `${color}|${metal}|${rough}`;
      let m = this.matCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
        this.matCache.set(key, m);
        this.materials.push(m);
      }
      return m;
    };
    this.pad = buildPad(site, vehicle, (g) => { this.geometries.push(g); return g; }, mat, opts);
    this.group.add(this.pad.group);
    this.shadowRadius = Math.max(140, vehicle.height * 1.9);
    for (const o of this.pad.terrainParts ?? []) {
      const mats: { mat: THREE.Material; base: number }[] = [];
      o.traverse((c) => {
        const m = (c as THREE.Mesh).material;
        if (Array.isArray(m)) for (const x of m) mats.push({ mat: x, base: x.opacity });
        else if (m) mats.push({ mat: m, base: m.opacity });
      });
      this.terrain.push({ object: o, materials: mats });
    }

    const mouth = this.pad.mouthRadius;
    this.smoke = new GroundSmoke({
      count: 300,
      trenchAzimuth: this.pad.trenchAzimuth,
      mouthRadius: mouth * 0.9,
      puffSize: Math.max(7, mouth * 1.05),
      speed: Math.max(28, vehicle.height * 0.8),
      emitDuration: 13,
      opacity: 1,
    });
    // Second, slower layer. One sheet of billboards, however many, reads as a
    // set of discrete discs because every puff moves at the same rate and dies
    // at the same age. A sparser layer of much larger, much slower, much
    // fainter puffs living three times as long sits behind it, and the two
    // together read as one volume with an inside and an outside.
    this.smokeSlow = new GroundSmoke({
      count: 150,
      trenchAzimuth: this.pad.trenchAzimuth,
      mouthRadius: mouth * 1.5,
      puffSize: Math.max(16, mouth * 2.4),
      speed: Math.max(11, vehicle.height * 0.3),
      color: 0xc6cad2,
      hot: 0xffc890,
      emitDuration: 17,
      life: 78,
      rise: 0.42,
      opacity: 0.34,
    });
    this.smokeSlow.mesh.renderOrder = 3;
    // Third, lingering layer (V03): what is left over the pad minutes later,
    // far more of it from solid motors, carried off by the flight's own
    // surface wind — the mean of it, so the cloud does not swing with the
    // gusts — and standing where it formed on a calm day.
    const first = vehicle.stages[0];
    const solid = !!first && (exhaustKind(first) === 'solid' || (first.boosters ?? []).some((b) => exhaustKind(b) === 'solid'));
    this.smokeLinger = new GroundSmoke({
      count: 110,
      trenchAzimuth: this.pad.trenchAzimuth,
      mouthRadius: mouth * 2,
      puffSize: Math.max(26, mouth * 2.8) * (solid ? 1.6 : 1),
      speed: Math.max(6, vehicle.height * 0.15),
      color: 0xcdd0d6,
      hot: 0xe8d8c0,
      emitDuration: 26,
      life: 420,
      rise: 0.16,
      grow: 0.045,
      opacity: solid ? 0.55 : 0.3,
    });
    this.smokeLinger.mesh.renderOrder = 2;
    const d = opts.dynamics;
    const wind: WindScenario | null = d && d.model === 'sixDof' && d.wind !== 'calm' ? { ...windScenario(d), gustAmplitudeENU: { x: 0, y: 0, z: 0 } } : null;
    if (wind) {
      const w = windVelocityENU(wind, 10, 0);
      // pad axes: x east, y up, z south
      this.drift.set(w.x, 0, -w.y);
    }
    this.glow = new PadGlow(Math.max(30, mouth * 4));
    const deck = this.pad.deck ?? this.pad.group;
    deck.add(this.smokeSlow.mesh);
    deck.add(this.smokeLinger.mesh);
    deck.add(this.smoke.mesh);
    deck.add(this.glow.mesh);
  }

  /**
   * ECI position of the pad, from the frame's own sidereal angle.
   *
   * There used to be a special case here for the prelaunch frames, because
   * `Simulation` seeded `state.r` from the site at `gmst0` while `state.theta`
   * was already `gmst0 + OMEGA_EARTH * t0` with t0 = -10 s — ten seconds of
   * Earth rotation, 3-5 km of pad offset, until the integrator re-synced them
   * on the first step. The physics wave fixed the seed (simulation.ts seeds
   * `state.r` at `theta0 + OMEGA_EARTH * t0`, measured at a pad offset of
   * 0.000 km), so the correction is dead code and is gone: the pad now comes
   * from one expression for the whole flight, which is the only way the
   * hand-over at liftoff can be continuous by construction rather than by
   * agreement.
   */
  private siteEci(frame: VisualFrame): Vec3 {
    const out = this.siteVec;
    const p = this.padFixed;
    let q = this.padPole;
    if (Number.isFinite(frame.jd)) {
      // the flight's turn is the pole's matrix times the Earth's angle (src/physics/flight-earth.ts): the angle is the
      // frame's, the pole the table's at the frame's instant, as `earth.turn` forms it; the pad is that turn's inverse
      // of its Earth-fixed place (the pole's part, 11.8 m at the fleet's lift-off, is held while the pole is the same)
      const e = tableEop({ a: frame.jd, b: 0 });
      if (e.xp !== this.poleKey[0] || e.yp !== this.poleKey[1]) {
        this.poleKey[0] = e.xp; this.poleKey[1] = e.yp;
        this.padPole = q = matVec(matT(polarMotion(e.xp, e.yp)), p);
      }
    } else {
      // a frame with no date (one made by hand): where the vehicle stands on the pad, the vehicle's own place marks
      // it; anywhere else the pad is where the Earth's angle alone puts it
      const c0 = Math.cos(frame.theta), s0 = Math.sin(frame.theta);
      const r = frame.r;
      const fx = r ? c0 * r.x + s0 * r.y : NaN, fy = r ? -s0 * r.x + c0 * r.y : NaN;
      q = r && Math.hypot(fx - p.x, fy - p.y, r.z - p.z) < PAD_STANDS_WITHIN ? { x: fx, y: fy, z: r.z } : p;
    }
    // turned by the frame's Earth angle, inlined so the hot path does not allocate a Vec3 per rendered frame
    const c = Math.cos(frame.theta), s = Math.sin(frame.theta);
    out.x = c * q.x - s * q.y;
    out.y = s * q.x + c * q.y;
    out.z = q.z;
    return out;
  }

  /**
   * A booster in the frame flying back to be caught by this pad's tower: how
   * high its base is above the level the vehicle stood on, and where the arms
   * hold it.
   */
  private towerReturn(frame: VisualFrame): TowerReturn | undefined {
    for (const d of frame.debris) {
      const target = d.recovery?.target;
      if (target?.kind !== 'tower') continue;
      const anchor = d.anchor ?? 0;
      const bx = d.r.x + d.dir.x * anchor, by = d.r.y + d.dir.y * anchor, bz = d.r.z + d.dir.z * anchor;
      return { baseHeight: geodeticFromEcef({ x: bx, y: by, z: bz }).h - this.siteAltitude, catchHeight: target.catchHeight ?? 0 };
    }
    return undefined;
  }

  /**
   * Fade the local terrain patch out with slant range instead of popping it
   * off at a fixed distance: a 13 km disc of tan geometry composited over the
   * Blue-Marble globe reads as a lens with a hard rim from a few tens of km up.
   */
  private setTerrainFade(f: number): void {
    if (Math.abs(f - this.terrainFade) < 0.004) return;
    this.terrainFade = f;
    for (const entry of this.terrain) {
      entry.object.visible = f > 0.01;
      for (const m of entry.materials) m.mat.opacity = m.base * f;
    }
  }

  /**
   * Position and orient the complex, then animate it from the frame.
   *
   * @param night 0 = full day, 1 = night at the pad. Drives the floodlights,
   *        which are the only thing that makes a night launch visible at all
   *        (see `padFloodlights` in pads.ts).
   */
  update(scene: SceneManager, frame: VisualFrame, night: number): void {
    this.pad.setNight?.(night);
    const r = this.siteEci(frame);
    scene.toScene(r, this.tmp);
    this.group.position.copy(this.tmp);
    // laid on the ellipsoid's normal (D-51), so the terrain's rim kilometres out lies on the ground; the stack stands
    // on the same plumb line, as the flight stands it (group (e)), 0.19° from the radius at 45°
    const { east, north, up } = enuBasis(this.latRad, Math.atan2(r.y, r.x));
    this.basis.makeBasis(
      this.xAxis.set(east.x, east.y, east.z),
      this.yAxis.set(up.x, up.y, up.z),
      this.zAxis.set(-north.x, -north.y, -north.z),
    );
    this.group.quaternion.setFromRotationMatrix(this.basis);
    const dist = this.group.position.distanceTo(scene.camera.position);
    this.group.visible = dist < TERRAIN_FAR;
    if (!this.group.visible) return;
    this.setTerrainFade(clamp01(1 - smoothstep(TERRAIN_NEAR, TERRAIN_FAR, dist)));
    // The structures are opaque and a few tens of metres across, so there is
    // no fade to do: past ~55 km a 120 m mast is under two pixels and the only
    // thing switching it off changes is the draw-call count.
    if (this.pad.structures) this.pad.structures.visible = dist < STRUCTURES_FAR;

    this.pad.animate(frame.t, baseHeight(frame), this.towerReturn(frame));

    // The first stage's ignition time is only meaningful once it has ignited
    // (a liquid core lights several seconds *before* T-0, so the raw field is
    // 0 both on an un-ignited pad and at liftoff). A pad abort must not blow a
    // cloud out of the trench.
    const st0 = frame.stages.length ? frame.stages[0] : null;
    if (!st0 || !st0.ignited) {
      this.smoke.update(-1, 0);
      this.smokeSlow.update(-1, 0);
      this.smokeLinger.update(-1, 0);
      this.glow.update(0, frame.t);
      return;
    }
    const since = frame.t - (st0.ignitionTime ?? 0);
    // the cloud builds at ignition and dissipates over the following half minute
    const cloud = smoothstep(-0.15, 0.4, since) * (1 - smoothstep(20, 36, since));
    this.smoke.update(since, cloud, this.drift);
    // the slow layer lags the jet and hangs around long after it has stopped
    this.smokeSlow.update(since, smoothstep(0.2, 2.5, since) * (1 - smoothstep(48, 95, since)), this.drift);
    // and what is left of it all hangs over the pad for minutes
    this.smokeLinger.update(since, smoothstep(1, 8, since) * (1 - smoothstep(240, 480, since)), this.drift);
    const near = 1 - smoothstep(25, 220, frame.altitudeAGL);
    this.glow.update(frame.thrust > 0 ? near * Math.max(0.25, frame.throttle) : 0, frame.t);
  }

  dispose(): void {
    this.smoke.dispose();
    this.smokeSlow.dispose();
    this.smokeLinger.dispose();
    this.glow.dispose();
    for (const m of this.materials) m.dispose();
    for (const g of this.geometries) g.dispose();
    this.geometries = [];
    this.terrain = [];
    disposeObject(this.group);
  }
}
