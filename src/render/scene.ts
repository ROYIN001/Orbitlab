/**
 * Three.js scene with a floating origin: every object is positioned relative
 * to `origin` (the tracked vehicle, in ECI metres) so that float32 precision
 * is preserved near the camera. Scene axes coincide with ECI axes (Z = north).
 *
 * The scene is driven from a `VisualFrame`: Earth orientation, cloud drift, sky
 * colour, fog and exposure are all functions of the frame, so a replayed flight
 * renders identically to the live run.
 */
import * as THREE from 'three';
import { createWebGLRenderer } from './webgl-renderer';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { AERIAL, PhysicalSky } from './atmosphere';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { Vec3 } from '../physics/vec3';
import type { VisualFrame } from '../physics/frame';
import { buildMoon, type MoonView } from './moon';
import { R_EARTH } from '../physics/constants';
import { WGS84_F, geodeticFromEcef } from '../astro/base/geodesy';
import { ellipsoidGeometry } from './earth-shape';
import { skyState, type SkyState } from './sky';
import { buildStarField } from './stars';
import { sharpenEarthTextures } from './sharpness';
import { clamp01, hash11, smoothstep } from './noise';

const EARTH_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
vUv = uv;
vNormalW = normalize(mat3(modelMatrix) * normal);
vec4 wp = modelMatrix * vec4(position, 1.0);
vPosW = wp.xyz;
gl_Position = projectionMatrix * viewMatrix * wp;
#include <logdepthbuf_vertex>
}
`;
/*
 * Both custom shaders end with the two body chunks three.js appends to every
 * built-in material:
 *
 *   #include <tonemapping_fragment>   ACES filmic at `toneMappingExposure`
 *   #include <colorspace_fragment>    linear -> sRGB for the output buffer
 *
 * Only the *body* chunks. three already injects `tonemapping_pars_fragment`
 * and `colorspace_pars_fragment` into the prefix of every non-raw
 * ShaderMaterial (WebGLProgram, prefixFragment), and neither has an include
 * guard, so adding the pars chunks here would redeclare `toneMappingExposure`
 * and redefine ACESFilmicToneMapping — a GLSL redefinition error that makes
 * the planet disappear. `tonemapping_fragment` compiles to nothing when
 * TONE_MAPPING is undefined, so this is safe whatever the renderer is set to.
 *
 * Every constant below is tuned for the *tone-mapped* pipeline: the encoder
 * lifts the midtones hard (linear 0.05 leaves as 0.20, 0.30 as 0.66), so the
 * night lights, the limb rim and the specular term are all a fraction of what
 * they were when the shader wrote raw linear values into an sRGB buffer.
 *
 * The shaders' notes are out here, not in the GLSL: text in a shader string
 * ships verbatim.
 */
/*
 * EARTH_FRAG.
 * - perturbNormal: tangent-space normal perturbation built from screen-space
 *   derivatives (Mikkelsen's method, the same one three's bump/normal chunks
 *   use). The sphere carries no tangent attribute and generating one for a
 *   128x96 globe would double its vertex data for a term that is only ever a
 *   shading detail.
 * - Relief. The normal map is a real elevation derivative, so it shades
 *   mountain ranges and ocean trenches by the sun's own direction — the
 *   Himalayas, the Andes and the Rockies pick up a terminator shadow instead
 *   of staying as flat as the photograph they are painted with.
 * - Day/night (cosSunGeo) is a planet-scale quantity: taking it from the
 *   perturbed normal would let a hillside flip its own local time and scatter
 *   city lights across the sunlit side.
 * - Sun glint off water. Tighter and weaker than it was: tone mapping lifts
 *   it hard, and a broad pow-48 lobe at the old gain blew out into a haze
 *   blob over the ocean instead of reading as a glint. It uses the geometric
 *   normal: a 110-power lobe off a perturbed normal turns the relief into
 *   glitter wherever the specular map bleeds onto a coast.
 * - V02: under the scattering sky (uAerial) the ground is seen through the air
 *   in front of it, with the sky's own model (atmosphere.ts, `AERIAL`): its
 *   light dimmed by the transmittance of that stretch and the light the
 *   stretch scatters in added — the blue haze over the disc from orbit,
 *   thickening into the sky's limb glow at the limb, distant ground fading
 *   into the horizon from the air, no haze on the night side. The rim is the
 *   gradient sky's stand-in for that and is off then (rimGain 0). The ground
 *   is lit then by the sun through the air and by the sky (`daylight`), and
 *   the glint by the sun alone (`sunColour`): both as at noon before, and
 *   reddened and dimmed by a low sun.
 */
const EARTH_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D dayMap;
uniform sampler2D nightMap;
uniform sampler2D specMap;
uniform sampler2D normalMap;
uniform float normalScale;
uniform vec3 sunDir;
uniform vec3 camPos;
uniform float rimGain;
${AERIAL}
varying vec2 vUv;
varying vec3 vNormalW;
varying vec3 vPosW;
vec3 perturbNormal(vec3 N, vec3 p, vec2 uv, vec3 mapN) {
vec3 q0 = dFdx(p), q1 = dFdy(p);
vec2 st0 = dFdx(uv), st1 = dFdy(uv);
vec3 q1perp = cross(q1, N), q0perp = cross(N, q0);
vec3 T = q1perp * st0.x + q0perp * st1.x;
vec3 B = q1perp * st0.y + q0perp * st1.y;
float det = max(dot(T, T), dot(B, B));
float scale = (det == 0.0) ? 0.0 : inversesqrt(det);
return normalize(T * (mapN.x * scale) + B * (mapN.y * scale) + N * mapN.z);
}
void main() {
#include <logdepthbuf_fragment>
vec3 nGeo = normalize(vNormalW);
vec3 mapN = texture2D(normalMap, vUv).xyz * 2.0 - 1.0;
mapN.xy *= normalScale;
vec3 n = normalScale > 0.001 ? perturbNormal(nGeo, vPosW, vUv, mapN) : nGeo;
float cosSunGeo = dot(nGeo, sunDir);
float cosSun = dot(n, sunDir);
float dayF = smoothstep(-0.12, 0.25, cosSunGeo);
vec3 day = texture2D(dayMap, vUv).rgb;
vec3 night = texture2D(nightMap, vUv).rgb;
vec3 col = day * (0.09 + 0.95 * max(cosSun, 0.0));
if (uAerial > 0.5) col = day * (0.09 + 0.95 * daylight(RG, cosSun, cosSunGeo));
col = mix(night * 0.55 + day * 0.012, col, dayF);
float spec = texture2D(specMap, vUv).r;
vec3 viewDir = normalize(camPos - vPosW);
vec3 h = normalize(sunDir + viewDir);
float s = pow(max(dot(nGeo, h), 0.0), 110.0) * spec * dayF * 0.30;
vec3 glint = vec3(s * 0.9, s * 0.95, s);
if (uAerial > 0.5) glint *= sunColour(RG, cosSunGeo);
col += glint;
float rim = pow(1.0 - max(dot(nGeo, viewDir), 0.0), 4.5);
col += vec3(0.30, 0.55, 1.0) * rim * (0.14 * dayF + 0.008) * rimGain;
if (uAerial > 0.5) col = aerialPerspective(col, uAerialCam, -viewDir, RG, sunDir);
gl_FragColor = vec4(col, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}
`;
const ATMO_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
vNormalW = normalize(mat3(modelMatrix) * normal);
vec4 wp = modelMatrix * vec4(position, 1.0);
vPosW = wp.xyz;
gl_Position = projectionMatrix * viewMatrix * wp;
#include <logdepthbuf_vertex>
}
`;
/**
 * V02: the sun's illuminance in the scattering sky's units, set so noon reads
 * like the gradient sky it replaces — on the ground. Above it, with the
 * ground factor, it falls to the scene's own sun (SUN_INTENSITY), the light
 * the globe, the clouds and the vehicles are lit by: the globe's aerial
 * perspective has to take the sky's illuminance to meet the sky at the
 * horizon and at the limb, and at 8 from orbit its haze, 2.4 times what lights
 * the ground under it, veiled the disc in pale blue (open ocean 40° off the
 * nadir of 400 km, the sun 50° up, came out (71, 113, 172); at the scene's sun
 * (33, 65, 116), and (4, 16, 41) with no haze at all; docs/PHYSICS.md §12).
 * Below 72 km the haze takes it only where nothing shows through the air, and
 * the scene's sun where the ground does (`AERIAL`, the haze's light).
 */
const SKY_ILLUMINANCE = 8;

/*
 * ATMO_FRAG, the 110 km shell: the gradient sky's limb glow, not drawn under
 * the scattering sky (`setPhysicalSky`).
 * - band: brightest exactly at the silhouette, where the line of sight runs the
 *   longest way through the shell, and falling away towards the sub-camera
 *   point. The previous band peaked at d = 0.32 — about 70° in from the limb —
 *   which put a broad additive lobe in the middle of the sunlit disc; once the
 *   shader was tone-mapped that lobe blew out into a white blob sitting on the
 *   planet.
 * - sunset: warm scattering right at the terminator, cool blue elsewhere.
 * - The rim is additive: the alpha term is the blend weight, so the colour is
 *   tone-mapped and encoded first and only then scaled into the buffer.
 */
const ATMO_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 sunDir;
uniform vec3 camPos;
uniform float rimGain;
varying vec3 vNormalW;
varying vec3 vPosW;
void main() {
#include <logdepthbuf_fragment>
vec3 n = normalize(vNormalW);
vec3 viewDir = normalize(camPos - vPosW);
float d = max(dot(n, viewDir), 0.0);
float band = pow(1.0 - d, 3.0);
float lit = 0.2 + 0.8 * smoothstep(-0.25, 0.35, dot(n, sunDir));
float sunset = smoothstep(-0.25, 0.05, dot(n, sunDir)) * (1.0 - smoothstep(0.05, 0.4, dot(n, sunDir)));
vec3 col = mix(vec3(0.35, 0.6, 1.0), vec3(1.0, 0.55, 0.25), sunset * 0.8) * band * lit;
gl_FragColor = vec4(col * rimGain, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.a = band * lit * 0.62 * rimGain;
}
`;

/**
 * "Fog disabled" distances. Every fogged material in this scene is metre-scale
 * pad/vehicle geometry within a few tens of km of the camera; the Earth globe,
 * the atmosphere shell, the clouds and the star field all opt out of fog, so a
 * near plane of 1e9 m guarantees a fog factor of exactly 0 everywhere.
 */
const FOG_OFF_NEAR = 1e9;
const FOG_OFF_FAR = 2e9;

/** The key light's shadow biases at the pad (`SceneManager.setShadowFocus`). */
const SHADOW_BIAS = { depth: -0.0008, normal: 0.6 };
/** Full-sun intensity of the key light (outside the Earth's shadow). */
const SUN_INTENSITY = 3.3;

/**
 * Bloom. The threshold is in LINEAR light, above the tone mapper: 1.0 is what
 * an ACES-exposed frame renders as white, so only the plume core, the ignition
 * flash, the sun and the brightest specular glints cross it. A daytime pad —
 * concrete at 0.5, sky at 0.3 — stays entirely below and does not glow.
 */
const BLOOM_THRESHOLD = 1.0;
const BLOOM_RADIUS = 0.5;
/** …at the pad, where the haze already scatters, and in vacuum, where it does not. */
const BLOOM_GROUND = 0.32;
const BLOOM_SPACE = 0.62;


const WHITE = new THREE.Color(1, 1, 1);
/** warm bounce off soil and concrete at the pad */
const TERRAIN_BOUNCE = new THREE.Color(0x6a5a46);
/** Earth-shine: sunlight bounced off ocean and cloud, seen from orbit */
const EARTH_BOUNCE = new THREE.Color(0x5a86c0);
/** sunlight above the haze */
const SUN_WHITE = new THREE.Color(0xfff4e0);
/** sunlight through a long slant path near the horizon */
const SUN_LOW = new THREE.Color(0xff9d5c);


export interface EarthTextures {
  day: THREE.Texture;
  night: THREE.Texture;
  spec: THREE.Texture;
  /** elevation-derived normal map; relief shading is skipped when it is missing */
  normal: THREE.Texture | null;
  clouds: THREE.Texture | null;
}

/** Strength of the Earth's relief shading (0 disables the whole term). */
const RELIEF_STRENGTH = 0.85;

/** Height of the cloud layer's sphere above R_EARTH, m. */
const CLOUD_HEIGHT = 9000;

/**
 * V02: the clouds seen through the air in front of them, as the globe is
 * (EARTH_FRAG), patched into their Lambert material once its colour is set.
 * Under the scattering sky a texel the map leaves clear (alpha under 1/255,
 * some 40 % of the map) is dropped before the march rather than blended in
 * at nothing.
 */
const CLOUD_AERIAL = /* glsl */ `
if (uAerial > 0.5) {
if (gl_FragColor.a < 0.004) discard;
vec3 dirW = normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz);
vec3 upW = normalize(cameraPosition + dirW * length(vViewPosition) - earthCentre);
gl_FragColor.rgb = aerialPerspective(gl_FragColor.rgb * sunColour(RG + ${CLOUD_HEIGHT.toFixed(1)}, dot(upW, sunDir)), uAerialCam, dirW, RG + ${CLOUD_HEIGHT.toFixed(1)}, sunDir);
}
`;

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly earthGroup = new THREE.Group();
  readonly earthMesh: THREE.Mesh;
  readonly cloudMesh: THREE.Mesh | null;
  readonly atmoMesh: THREE.Mesh;
  /** C01: the Moon (hidden unless `setMoon` places it) */
  readonly moon: MoonView;
  readonly stars: THREE.Points;
  readonly sun: THREE.DirectionalLight;
  readonly ambient: THREE.AmbientLight;
  readonly hemi: THREE.HemisphereLight;
  /** Earth-shine fill from nadir, the only fill light there is in vacuum */
  readonly albedo: THREE.DirectionalLight;
  /** screen-space marker for the tracked vehicle when it is too small to see */
  readonly marker: THREE.Sprite;
  private earthMat: THREE.ShaderMaterial;
  private atmoMat: THREE.ShaderMaterial;
  private starsMat: THREE.ShaderMaterial;
  private markerMat: THREE.SpriteMaterial;
  private markerTex: THREE.CanvasTexture;
  private markerCanvas: HTMLCanvasElement;
  private markerLabel = '';
  /** viewport size in CSS pixels, kept for the marker's angular-size test */
  private viewH = 1;
  /**
   * One Fog instance that stays attached to the scene for the whole flight.
   *
   * Assigning `scene.fog = null` flips the `USE_FOG` define on every material
   * in the scene and forces a full shader recompile at whatever altitude the
   * haze switches off: measured at 98.9 ms (≈6 dropped frames) on the frame
   * where it happened, with the program count jumping 39 → 49. "No fog" is
   * therefore expressed by pushing `near`/`far` past anything the fogged
   * materials can ever reach, which costs one uniform upload.
   */
  private fog = new THREE.Fog(0x000000, FOG_OFF_NEAR, FOG_OFF_FAR);
  private shadowPos = new THREE.Vector3();
  private shadowRadius = 400;
  private shadowOn = false;
  /** the shadow map has been rendered at least once (see `update`) */
  private shadowPrimed = false;
  private sd = new THREE.Vector3(1, 0, 0);
  private qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  private qz = new THREE.Quaternion();
  private zAxis = new THREE.Vector3(0, 0, 1);
  private camEci = new THREE.Vector3();
  /** the camera as the scattering sky's spherical shell sees it (`update`) */
  private skyEci = new THREE.Vector3();
  private camUp = new THREE.Vector3();
  private hazeColor = new THREE.Color(0.62, 0.68, 0.76);
  private pmrem: THREE.PMREMGenerator;
  private envCanvas: HTMLCanvasElement;
  private envTex: THREE.CanvasTexture;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envKey = -1;
  /** saved scissor box, so `prewarm` can restore it (see `prewarm`) */
  private prevScissor = new THREE.Vector4();
  private envSky = new THREE.Color();
  private envHorizon = new THREE.Color();
  private envGround = new THREE.Color();
  /** scratch for the light rebalance and the eclipse test (no per-frame allocation) */
  private envBasis = new THREE.Matrix4();
  private envX = new THREE.Vector3();
  private envZ = new THREE.Vector3();
  private envQuat = new THREE.Quaternion();
  private hemiSky = new THREE.Color();
  private hemiGround = new THREE.Color();
  private perp = new THREE.Vector3();
  private originV = new THREE.Vector3();
  origin: Vec3 = { x: 0, y: 0, z: 0 };
  /** post-processing chain: MSAA scene target -> bloom -> tone map + sRGB */
  private composer: EffectComposer;
  private sceneTarget: THREE.WebGLRenderTarget;
  /** null when the GPU cannot render to a half-float target (see the constructor) */
  private bloomPass: UnrealBloomPass | null = null;
  /** the GPU can render to the half-float targets the glow needs */
  readonly glowSupported: boolean;
  /** V02: the scattering sky, when the GPU can hold its tables */
  private physicalSky: PhysicalSky | null = null;
  /** on only while there is a sky to draw: the constructor turns it on with the sky */
  private physicalSkyOn = false;
  /**
   * sky colour pre-compensated for the output pass's tone mapping: the scene's
   * background, black (the renderer's own default) until the first `update`
   */
  private clearColor = new THREE.Color(0, 0, 0);
  private clearKey = '';
  /**
   * V02: what the aerial perspective reads, shared by the globe's and the
   * clouds' materials: the scattering sky's three tables (bound once it exists;
   * a null sampler is three's empty texture), its switch, the sky pass's
   * illuminance and the scene's own sun (the haze's light blends from one to
   * the other with the air's transmittance, `AERIAL`), and the Earth's centre
   * under the floating origin.
   */
  private aerial = {
    uTransmittance: { value: null as THREE.Texture | null }, uMultiScatter: { value: null as THREE.Texture | null }, uSkyLight: { value: null as THREE.Texture | null },
    uAerial: { value: 0 }, uSunIlluminance: { value: SKY_ILLUMINANCE }, uSceneSun: { value: SUN_INTENSITY }, earthCentre: { value: new THREE.Vector3() },
    // the camera where the haze's spherical shell sees it: on its radius at its height above WGS-84 (`update`)
    uAerialCam: { value: new THREE.Vector3() },
  };

  constructor(canvas: HTMLCanvasElement, tex: EarthTextures) {
    // `antialias` is a request for a multisampled *default* framebuffer, and
    // the scene is no longer drawn into one — every frame goes through the
    // composer's own 4x target (see the end of this constructor). Asking for
    // both would allocate a multisample buffer for the canvas that nothing ever
    // draws into.
    this.renderer = createWebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    // PCFSoftShadowMap was removed in three 0.18x and silently downgrades to
    // PCFShadowMap with a console warning on every renderer build
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    // FX-8: a restored context re-uploads the scene, but what was drawn into a
    // target only once is gone: the probe, the shadow map, the sky's tables
    canvas.addEventListener('webglcontextrestored', () => {
      this.envKey = -1;
      this.shadowPrimed = false;
      this.physicalSky?.invalidate();
    });
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 5e9);
    this.camera.up.set(0, 0, 1);
    // attached once and never detached, so the USE_FOG define never flips
    this.scene.fog = this.fog;

    // Earth
    tex.day.colorSpace = THREE.SRGBColorSpace;
    tex.night.colorSpace = THREE.SRGBColorSpace;
    sharpenEarthTextures(this.renderer, tex);
    // The WGS-84 ellipsoid the flight is flown on (D-51): the sphere flattened
    // by 1/298.257 along the pole (the geometry's y before `qx` turns it to
    // +z), 21.4 km under the 6,378.137 km sphere at the poles. The pads, the
    // landing zones and every body stand where the physics puts them on it.
    const geo = ellipsoidGeometry(R_EARTH, 128, 96);
    this.earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT, fragmentShader: EARTH_FRAG,
      uniforms: {
        dayMap: { value: tex.day }, nightMap: { value: tex.night }, specMap: { value: tex.spec },
        // A sampler uniform must be bound to something even when the feature is
        // off: an unbound sampler2D reads as unit 0 and would sample the day map
        // as if it were a normal map.
        normalMap: { value: tex.normal ?? flatNormalTexture() },
        normalScale: { value: tex.normal ? RELIEF_STRENGTH : 0 },
        sunDir: { value: new THREE.Vector3(1, 0, 0) }, camPos: { value: new THREE.Vector3() },
        rimGain: { value: 1 }, ...this.aerial,
      },
    });
    this.earthMesh = new THREE.Mesh(geo, this.earthMat);
    this.earthGroup.add(this.earthMesh);
    if (tex.clouds) {
      // The cloud map is a greyscale density: white cloud, as opaque as the
      // map is bright (an alpha map reads the green channel).
      const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, alphaMap: tex.clouds, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
      cm.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, this.aerial, { sunDir: this.earthMat.uniforms.sunDir });
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\n#define AERIAL_N 6\nuniform vec3 sunDir;\n${AERIAL}`)
          .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${CLOUD_AERIAL}`);
      };
      this.cloudMesh = new THREE.Mesh(ellipsoidGeometry(R_EARTH + CLOUD_HEIGHT, 96, 64), cm);
      this.earthGroup.add(this.cloudMesh);
    } else {
      this.cloudMesh = null;
    }
    this.atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.FrontSide,
      uniforms: {
        sunDir: { value: new THREE.Vector3(1, 0, 0) }, camPos: { value: new THREE.Vector3() }, rimGain: { value: 1 },
      },
    });
    // the shell's own axis is the scene's z already (no `qx`): flattened along it
    this.atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(R_EARTH + 110e3, 96, 64).scale(1, 1, 1 - WGS84_F), this.atmoMat);
    this.earthGroup.add(this.atmoMesh);
    this.scene.add(this.earthGroup);

    // C01: the Moon, shown where a flight to it needs it
    this.moon = buildMoon();
    this.scene.add(this.moon.mesh);

    this.stars = buildStarField(4e8, this.renderer.getPixelRatio());
    this.starsMat = this.stars.material as THREE.ShaderMaterial;
    this.scene.add(this.stars);

    // lights
    this.sun = new THREE.DirectionalLight(0xfff4e0, SUN_INTENSITY);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = SHADOW_BIAS.depth;
    this.sun.shadow.normalBias = SHADOW_BIAS.normal;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    // Fill light is near-neutral: a saturated blue ambient at this strength
    // repaints every vehicle slate blue and hides the per-vehicle liveries.
    this.ambient = new THREE.AmbientLight(0xc4c7cc, 0.3);
    this.scene.add(this.ambient);
    this.hemi = new THREE.HemisphereLight(0xa8c0e0, 0x6a5a46, 0.35);
    this.scene.add(this.hemi);
    // Earth-shine: in vacuum the only fill is sunlight bounced off the planet,
    // arriving from nadir and distinctly blue. Created here and never removed —
    // the light count is part of every lit material's program cache key, so
    // adding one mid-flight would recompile the whole scene.
    this.albedo = new THREE.DirectionalLight(0x7ea8d8, 0);
    this.scene.add(this.albedo);
    this.scene.add(this.albedo.target);

    // Space-view marker: the vehicle is ~0.03 px across from the default space
    // camera, so beyond a few hundred km it is represented by a fixed-size
    // sprite instead (see `updateMarker`).
    this.markerCanvas = document.createElement('canvas');
    this.markerCanvas.width = 320;
    this.markerCanvas.height = 128;
    this.markerTex = new THREE.CanvasTexture(this.markerCanvas);
    this.markerTex.colorSpace = THREE.SRGBColorSpace;
    this.drawMarker('');
    // `depthTest: false` on purpose. The sprite is a flat quad at the
    // vehicle's own depth, and from a few thousand kilometres away the Earth's
    // near surface is *closer* than that plane over part of the quad — so with
    // depth testing the marker was sliced off by the planet's bulge mid-word.
    // It is a screen-space annotation; it always draws on top.
    this.markerMat = new THREE.SpriteMaterial({ map: this.markerTex, transparent: true, depthWrite: false, depthTest: false, opacity: 0, sizeAttenuation: false, fog: false });
    this.marker = new THREE.Sprite(this.markerMat);
    this.marker.renderOrder = 10;
    this.marker.visible = false;
    this.marker.frustumCulled = false;
    this.scene.add(this.marker);

    // A tiny procedural sky/ground environment probe. Without one, every
    // metallic material (lattice towers, engine bells, Starship's steel) has
    // nothing to reflect and renders almost black.
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this.envCanvas = document.createElement('canvas');
    this.envCanvas.width = 64;
    this.envCanvas.height = 32;
    this.envTex = new THREE.CanvasTexture(this.envCanvas);
    this.envTex.mapping = THREE.EquirectangularReflectionMapping;
    this.envTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.environmentIntensity = 0.45;
    // Build a first probe immediately. `scene.environment` is part of every lit
    // material's program cache key (the ENVMAP define), so leaving it null until
    // the first rendered frame would make `prewarm` compile the whole scene in
    // its no-env variant and then recompile each material the first time it is
    // actually drawn — measured as a 13-14 ms hitch on the booster-separation
    // frame, when the debris materials first reach the renderer.
    this.updateEnvironment(skyState(0.4, 0), 0.4);

    // ------------------------------------------------- post-processing
    //
    // The scene is drawn into a half-float multisampled target, bloomed, and
    // resolved to the canvas by an `OutputPass` that applies exactly the tone
    // mapping and sRGB encoding the materials used to apply themselves: three
    // compiles every material with `NoToneMapping` while a render target is
    // bound (WebGLRenderer, `getParameters`), so the two never both run.
    //
    // The chain is ALWAYS in the path, even with bloom switched off, and the
    // toggle only flips `bloomPass.enabled`. Rendering to the canvas one frame
    // and to a target the next would flip the tone-mapping and colour-space
    // defines on every material in the scene, and the recompile that follows is
    // the same multi-frame hitch the fog and the shadow flags are carefully
    // written to avoid. Switching bloom off then costs one full-screen blit,
    // not a stall.
    //
    // A half-float colour attachment is only renderable with
    // EXT_color_buffer_float (or, on some mobile GPUs, only the half-float
    // variant). Without either the target is incomplete and every frame comes
    // out black, and `UnrealBloomPass` hard-codes half-float for its own eleven
    // targets. Such a GPU gets an 8-bit scene target and no bloom pass: the
    // same chain and the same tone mapping, highlights clipped at white before
    // it, and no glow to offer.
    const extensions = this.renderer.extensions;
    this.glowSupported = extensions.has('EXT_color_buffer_float') || extensions.has('EXT_color_buffer_half_float');
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.sceneTarget = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
      type: this.glowSupported ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, depthBuffer: true, stencilBuffer: false,
    });
    this.sceneTarget.texture.name = 'orbitlab.scene';
    this.composer = new EffectComposer(this.renderer, this.sceneTarget);
    // The sky colour is the scene's background, not the renderer's clear
    // colour: three encodes a clear colour for the target bound when it is SET,
    // and `update` runs with the canvas bound — sRGB numbers in a linear target,
    // space at (95, 104, 128) for (10, 14, 27). A background is encoded and
    // cleared inside `render`, with the target bound, so the pass's own clear
    // would only be a second one.
    this.scene.background = this.clearColor;
    const scenePass = new RenderPass(this.scene, this.camera);
    scenePass.clear = false;
    this.composer.addPass(scenePass);
    if (this.glowSupported) {
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(Math.max(1, size.x), Math.max(1, size.y)), BLOOM_GROUND, BLOOM_RADIUS, BLOOM_THRESHOLD);
      this.composer.addPass(this.bloomPass);
    }
    this.composer.addPass(new OutputPass());
    // V02: the physically based sky, where float targets exist for its tables
    if (this.glowSupported) {
      this.physicalSky = new PhysicalSky(this.renderer, THREE.HalfFloatType);
      this.scene.add(this.physicalSky.mesh);
      this.aerial.uTransmittance.value = this.physicalSky.transmittance;
      this.aerial.uMultiScatter.value = this.physicalSky.multiScatter;
      this.aerial.uSkyLight.value = this.physicalSky.skyLight;
      this.setPhysicalSky(true);
    }
  }

  /**
   * V02: the scattering sky, or (off, or no float targets) the gradient of
   * sky.ts. Under the scattering sky the globe and the clouds are seen through
   * its air (`AERIAL`), which is also their haze towards the limb, and the
   * atmosphere shell, the gradient sky's limb glow, is not drawn.
   */
  setPhysicalSky(on: boolean): void {
    this.physicalSkyOn = on && !!this.physicalSky;
    if (this.physicalSky) this.physicalSky.mesh.visible = this.physicalSkyOn;
    this.aerial.uAerial.value = this.physicalSkyOn ? 1 : 0;
    this.atmoMesh.visible = !this.physicalSkyOn;
  }

  get physicalSkyEnabled(): boolean {
    return this.physicalSkyOn;
  }

  /** Turn the bloom pass on or off (the rest of the chain always runs). */
  setBloom(on: boolean): void {
    if (this.bloomPass) this.bloomPass.enabled = on;
  }

  get bloomEnabled(): boolean {
    return this.bloomPass?.enabled ?? false;
  }

  /**
   * Regenerate the environment probe when the sky has changed appreciably.
   * The key is coarse (5 × 5 buckets) so a whole launch triggers a handful of
   * PMREM passes over a 64 × 32 source rather than one per frame.
   */
  private updateEnvironment(sky: SkyState, sunElev: number): void {
    // The sun's *elevation* is part of the key, the azimuth never is: the probe
    // is oriented so the sun always sits at u = 0.5 (see `orientEnvironment`).
    const elevBucket = Math.round((Math.max(-1, Math.min(1, sunElev)) + 1) * 6);
    const key = (Math.round(sky.dayFactor * 4) * 8 + Math.round(sky.groundFactor * 4)) * 16 + elevBucket;
    if (key === this.envKey) return;
    this.envKey = key;
    const g = this.envCanvas.getContext('2d')!;
    const W = this.envCanvas.width, H = this.envCanvas.height;
    const sky1 = this.envSky.copy(sky.color).multiplyScalar(1.15);
    const horizon = this.envHorizon.copy(sky.color).lerp(this.hazeColor, 0.45 * sky.dayFactor);
    const ground = this.envGround.setRGB(0.20, 0.19, 0.16).multiplyScalar(0.25 + 0.75 * sky.dayFactor * sky.groundFactor);
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `#${sky1.getHexString()}`);
    grad.addColorStop(0.48, `#${horizon.getHexString()}`);
    grad.addColorStop(0.52, `#${ground.getHexString()}`);
    grad.addColorStop(1, `#${ground.getHexString()}`);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // The sun itself. Without a bright, small highlight in the probe there is
    // nothing for a metal to reflect but a flat gradient, and every metallic
    // surface — engine bells, lattice towers, Starship's steel — renders as a
    // dull, near-black shape. `equirectUv` maps a direction to
    // u = atan2(z, x)/2π + 0.5, v = asin(y)/π + 0.5, and the canvas is uploaded
    // flipped (flipY), so v = 1 is the top row.
    const v = 0.5 + Math.asin(Math.max(-1, Math.min(1, sunElev))) / Math.PI;
    const cx = W * 0.5;
    const cy = (1 - v) * H;
    const rad = W * 0.085;
    const halo = g.createRadialGradient(cx, cy, 0, cx, cy, rad * 3.4);
    halo.addColorStop(0, 'rgba(255,248,230,0.95)');
    halo.addColorStop(0.16, 'rgba(255,236,196,0.55)');
    halo.addColorStop(0.5, 'rgba(255,224,180,0.16)');
    halo.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(cx, cy, rad * 3.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fffdf6';
    g.beginPath();
    g.arc(cx, cy, rad, 0, Math.PI * 2);
    g.fill();

    this.envTex.needsUpdate = true;
    const rt = this.pmrem.fromEquirectangular(this.envTex);
    this.envRT?.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
  }

  /**
   * Rotate the environment probe so its +Y is the camera's local up and its +X
   * is the horizontal direction of the sun.
   *
   * Without this the probe's sky/ground split sits on the world Y axis, which
   * near a launch site is some arbitrary direction through the planet — a pad
   * at 45° latitude reflected half sky and half dirt on every horizontal
   * surface. Pinning the sun to a fixed azimuth in probe space is also what
   * lets the probe be cached: only its elevation can change the image.
   */
  private orientEnvironment(up: THREE.Vector3, sd: THREE.Vector3): void {
    this.envX.copy(sd).addScaledVector(up, -sd.dot(up));
    if (this.envX.lengthSq() < 1e-8) this.envX.set(up.z, up.x, up.y).cross(up);
    this.envX.normalize();
    this.envZ.crossVectors(this.envX, up).normalize();
    this.envBasis.makeBasis(this.envX, up, this.envZ);
    this.envQuat.setFromRotationMatrix(this.envBasis);
    this.scene.environmentRotation.setFromQuaternion(this.envQuat);
  }

  /** Repaint the marker sprite's canvas (only when the vehicle name changes). */
  private drawMarker(label: string): void {
    const c = this.markerCanvas;
    const g = c.getContext('2d')!;
    const W = c.width, H = c.height;
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H * 0.38, r = 26;
    // Everything is drawn twice, dark then light. The marker has to stay
    // legible against a black sky and against sunlit cloud in the same pass,
    // and a single light stroke disappears over the second.
    const ring = (): void => {
      for (const a0 of [0.35, Math.PI - 0.35, Math.PI + 0.35, -0.35]) {
        g.beginPath();
        g.arc(cx, cy, r, a0, a0 + 0.9);
        g.stroke();
      }
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3));
        g.lineTo(cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9));
        g.stroke();
      }
    };
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 5.5;
    ring();
    g.strokeStyle = 'rgba(168,220,255,0.98)';
    g.lineWidth = 2.4;
    ring();
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.beginPath();
    g.arc(cx, cy, 4.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(214,240,255,0.95)';
    g.beginPath();
    g.arc(cx, cy, 2.6, 0, Math.PI * 2);
    g.fill();
    if (label) {
      // shrink to fit rather than clip: "Falcon 9 Block 5" and
      // "Союз-2.1а" are very different widths at the same point size
      let px = 17;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (; px > 9; px--) {
        g.font = `600 ${px}px "Helvetica Neue", Arial, sans-serif`;
        if (g.measureText(label).width <= W - 16) break;
      }
      const ty = H * 0.80;
      const tw = g.measureText(label).width;
      // a dark plate behind the caption, so the name reads over white cloud
      g.fillStyle = 'rgba(8,12,18,0.52)';
      const bw = tw + 16, bh = px + 10;
      const bx = cx - bw / 2, by = ty - bh / 2;
      const rr = bh / 2;
      g.beginPath();
      g.moveTo(bx + rr, by);
      g.arcTo(bx + bw, by, bx + bw, by + bh, rr);
      g.arcTo(bx + bw, by + bh, bx, by + bh, rr);
      g.arcTo(bx, by + bh, bx, by, rr);
      g.arcTo(bx, by, bx + bw, by, rr);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(224,242,255,0.96)';
      g.fillText(label, cx, ty);
    }
    this.markerLabel = label;
    this.markerTex.needsUpdate = true;
  }

  /**
   * Show the marker only once the vehicle itself has stopped being visible.
   *
   * A 70 m stack seen from the default space camera (~12 000 km away, 45° fov)
   * subtends about 0.03 px, so the space view is otherwise an empty planet with
   * coloured lines on it. The sprite has `sizeAttenuation = false`, which in
   * three means a constant *angular* size, so its scale is set from the fov and
   * the viewport height to land on a fixed number of pixels at any distance.
   *
   * @param vehicleSize longest dimension of the tracked object, m
   */
  private updateMarker(frame: VisualFrame, vehicleSize: number): void {
    if (frame.vehicleName && frame.vehicleName !== this.markerLabel) this.drawMarker(frame.vehicleName);
    const d = this.camera.position.length();
    const halfFov = Math.tan((this.camera.fov * Math.PI) / 360);
    // projected height of the vehicle, in CSS pixels
    const px = d > 1 ? (vehicleSize / d / (2 * halfFov)) * this.viewH : 1e9;
    const fade = 1 - smoothstep(6, 22, px);
    const on = fade > 0.01 && !frame.destroyed && d > 1;
    this.marker.visible = on;
    if (!on) return;
    this.markerMat.opacity = fade * 0.92;
    // 96 px tall on screen, whatever the distance and whatever the fov is.
    // The caption is about an eighth of the sprite, so anything much smaller
    // renders the vehicle name at under ten pixels and it stops being readable.
    const s = (96 / this.viewH) * 2 * halfFov;
    this.marker.scale.set(s * (this.markerCanvas.width / this.markerCanvas.height), s, 1);
  }

  // `setVehicleLabel(name)` used to live here, to override the marker's label
  // from outside. Nothing ever called it (`noUnusedLocals` does not catch a
  // public method, so it sat here unnoticed through two waves) and the label
  // is carried on the frame as `vehicleName`, which is the frame-driven answer.
  // Deleted rather than wired up.

  resize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.viewH = Math.max(1, h);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /**
   * Re-read `devicePixelRatio`. Called when the window moves to a display with
   * different scaling, or when the page is zoomed; `main.ts` watches for it.
   */
  setPixelRatio(): void {
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    if (pr === this.renderer.getPixelRatio()) return;
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.starsMat.uniforms.uPixelRatio.value = pr;
  }

  /** C01: the Moon at its ECI position (m) and turned by its body axes (row-major), or hidden. */
  setMoon(r: Vec3 | null, bodyToEci?: readonly number[]): void {
    if (!r || !bodyToEci) { this.moon.mesh.visible = false; return; }
    this.moon.place(this.toScene(r, this.moonPos), bodyToEci);
  }
  private moonPos = new THREE.Vector3();

  /** Convert an ECI position (m) into scene coordinates relative to the origin. */
  toScene(v: Vec3, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(v.x - this.origin.x, v.y - this.origin.y, v.z - this.origin.z);
  }

  /**
   * Restrict the shadow map to a small region (the pad) so a 2048² map still
   * produces crisp shadows at a site that is 6000 km from the scene origin.
   *
   * @param bias the shadow's depth bias (of the shadow camera's 0–1 depth) and
   *        normal bias (m), when not the pad's: its -0.0008 is 3.5 m or more of
   *        the 4.4 km or more the shadow camera spans, which a tower's shadow
   *        does not notice and a man's 1.8 m does (C01: Vostok-1 on the steppe)
   */
  setShadowFocus(pos: THREE.Vector3, radius: number, enabled: boolean, bias: { depth: number; normal: number } = SHADOW_BIAS): void {
    this.shadowPos.copy(pos);
    this.shadowRadius = radius;
    this.shadowOn = enabled;
    this.sun.shadow.bias = bias.depth;
    this.sun.shadow.normalBias = bias.normal;
  }

  /**
   * Per-frame update of Earth orientation, sun direction, sky and exposure.
   *
   * @param vehicleSize longest dimension of the tracked object, m — only the
   *        space-view marker uses it, and only to decide when the real geometry
   *        has become too small to see. The default is a mid-size launcher.
   */
  update(frame: VisualFrame, sunDir: Vec3, cameraAltitude: number, vehicleSize = 55): void {
    // Earth orientation: geometry is Y-up with the texture seam handled by the
    // SphereGeometry convention (u=0.5 at +X); rotate X by 90° so the pole is +Z,
    // then spin about Z by the sidereal angle.
    this.qz.setFromAxisAngle(this.zAxis, frame.theta);
    this.earthMesh.quaternion.copy(this.qz).multiply(this.qx);
    if (this.cloudMesh) {
      this.qz.setFromAxisAngle(this.zAxis, frame.theta + frame.t * 4e-7);
      this.cloudMesh.quaternion.copy(this.qz).multiply(this.qx);
    }
    this.earthGroup.position.set(-this.origin.x, -this.origin.y, -this.origin.z);
    const sd = this.sd.set(sunDir.x, sunDir.y, sunDir.z).normalize();
    (this.earthMat.uniforms.sunDir.value as THREE.Vector3).copy(sd);
    (this.atmoMat.uniforms.sunDir.value as THREE.Vector3).copy(sd);
    (this.earthMat.uniforms.camPos.value as THREE.Vector3).copy(this.camera.position);
    (this.atmoMat.uniforms.camPos.value as THREE.Vector3).copy(this.camera.position);
    this.aerial.earthCentre.value.copy(this.earthGroup.position);
    this.stars.position.copy(this.camera.position);

    const camEci = this.camEci.set(
      this.camera.position.x + this.origin.x,
      this.camera.position.y + this.origin.y,
      this.camera.position.z + this.origin.z,
    );
    this.camUp.copy(camEci);
    // `camUp` becomes the local vertical for the hemisphere light, the
    // environment probe and the Earth-shine fill, so it must be a unit vector
    // even in the degenerate frame where the camera sits on the Earth's centre
    if (this.camUp.lengthSq() <= 1) this.camUp.copy(this.zAxis);
    const sunElev = this.camUp.normalize().dot(sd);
    const sky = skyState(sunElev, cameraAltitude);
    if (this.physicalSky && this.physicalSkyOn) {
      // the sky pass's air and the haze where nothing shows through it see one sun (SKY_ILLUMINANCE falling to
      // SUN_INTENSITY in space); the haze blends to SUN_INTENSITY where the ground shows; the sun's disc and glare keep 8
      const illuminance = SUN_INTENSITY + (SKY_ILLUMINANCE - SUN_INTENSITY) * sky.groundFactor;
      this.aerial.uSunIlluminance.value = illuminance;
      this.camera.updateMatrixWorld();
      // The scattering tables are a spherical shell over the 6,378.137 km
      // sphere; the air is over WGS-84 (D-51). The sky is computed from the
      // camera's own height above the ground, on its radius: at Plesetsk the
      // pad lies 16.9 km inside that sphere, where every ray at or below the
      // horizon would have met its ground and left the sky black.
      const n = camEci.length();
      this.skyEci.copy(camEci);
      if (n > 1) this.skyEci.multiplyScalar((R_EARTH + geodeticFromEcef(camEci).h) / n);
      // the haze over the globe and the clouds marches the same shell from the same place: the ground and the
      // cloud deck it ends on are at their own heights above WGS-84 (RG and RG + CLOUD_HEIGHT)
      this.aerial.uAerialCam.value.copy(this.skyEci).add(this.earthGroup.position);
      this.physicalSky.update(this.camera, this.skyEci, sd, illuminance, SKY_ILLUMINANCE);
    }
    this.updateEnvironment(sky, sunElev);
    this.orientEnvironment(this.camUp, sd);
    this.renderer.toneMappingExposure = sky.exposure;
    this.setSkyClearColor(sky);
    // Bloom is a scattering effect, and what scatters changes with altitude: at
    // the pad the air already does it (and the haze in `sky.ts` is that term),
    // in vacuum only the camera does, and that is where the plume, the city
    // lights and the sun have nothing between them and the lens.
    if (this.bloomPass) this.bloomPass.strength = BLOOM_GROUND + (BLOOM_SPACE - BLOOM_GROUND) * (1 - sky.groundFactor);
    this.starsMat.uniforms.uOpacity.value = sky.stars;
    this.stars.visible = sky.stars > 0.004;
    const rim = 0.25 + 0.75 * (1 - sky.groundFactor);
    // under the scattering sky the aerial perspective is the globe's limb (EARTH_FRAG)
    this.earthMat.uniforms.rimGain.value = this.physicalSkyOn ? 0 : rim;
    this.atmoMat.uniforms.rimGain.value = rim;

    // ---------------------------------------------------------- eclipse
    // A cylindrical shadow behind the Earth with a soft edge: `shadow` is 1 in
    // full sun, 0 deep in the umbra. Crossing the 4 %-of-a-radius penumbra band
    // takes about half a minute of orbital motion, which is what makes umbra
    // entry read as a sunset rather than as a switch — no wall-clock ramp, so a
    // replay at any warp reproduces it exactly. The same test also keeps a
    // night launch dark, which is why it is applied on the pad too.
    const o = this.originV.set(this.origin.x, this.origin.y, this.origin.z);
    const along = o.dot(sd);
    this.perp.copy(o).addScaledVector(sd, -along);
    // Two soft edges, not one hard one. The radial term is the penumbra at the
    // limb; the along-track term is what a point ON the surface crosses, and
    // testing `along < 0` alone would switch the sun off the instant it sets —
    // a visible pop on the pad. 6 % of a radius is roughly 3.4° of solar
    // elevation, i.e. the length of a real sunset.
    const behind = smoothstep(0, -R_EARTH * 0.06, along);
    const radial = smoothstep(R_EARTH * 0.985, R_EARTH * 1.03, this.perp.length());
    const shadow = o.lengthSq() < 1 ? 1 : 1 - behind * (1 - radial);
    // Atmospheric extinction, which only exists while there is atmosphere
    // between the camera and the sun: a low sun is both weaker and redder, and
    // without this the vehicle on the pad is lit like noon under an orange sky.
    const low = sky.groundFactor * (1 - sky.dayFactor);
    this.sun.intensity = SUN_INTENSITY * shadow * (1 - 0.45 * low);
    this.sun.color.copy(SUN_WHITE).lerp(SUN_LOW, low);

    // ------------------------------------------------- fill-light balance
    // How much of the sky the Earth covers from here, and how much of the disc
    // is lit. At the pad both are 1; at GEO the planet is a small, mostly
    // irrelevant lamp.
    const rMag = Math.max(R_EARTH, o.length());
    const earthArc = Math.asin(Math.min(1, R_EARTH / rMag)) / (Math.PI / 2);
    const litDisc = clamp01(0.5 + 0.5 * (rMag > 1 ? o.dot(sd) / rMag : 1));
    const earthFill = earthArc * (0.12 + 0.88 * litDisc);
    const g = sky.groundFactor;
    this.ambient.intensity = sky.ambient;
    // The hemisphere axis is pinned to local up at every altitude. It used to
    // snap from up to the sun direction as the ground factor crossed 0.5, i.e.
    // a visible lighting pop at ~47 km, half way through the ascent.
    this.hemi.position.copy(this.camUp);
    this.hemi.intensity = sky.hemi * (g + (1 - g) * earthFill) * (0.25 + 0.75 * shadow);
    // Desaturate the sky fill towards white so it lifts the shadowed side
    // without repainting it: at full strength the blue drowns the liveries.
    this.hemiSky.copy(sky.color).lerp(WHITE, 0.55).multiplyScalar(1.1);
    this.hemi.color.copy(this.hemiSky);
    // ...and cross-fade the bounce from terrain brown to Earth albedo blue,
    // because in vacuum there is no ground below, only the planet.
    this.hemiGround.copy(TERRAIN_BOUNCE).lerp(EARTH_BOUNCE, 1 - g);
    this.hemi.groundColor.copy(this.hemiGround);
    // Earth-shine proper: a directional fill arriving from nadir. Only in
    // space — near the pad the hemisphere light is already the ground bounce.
    this.albedo.position.copy(this.shadowPos).addScaledVector(this.camUp, -Math.max(2000, this.shadowRadius * 6));
    this.albedo.target.position.copy(this.shadowPos);
    this.albedo.target.updateMatrixWorld();
    this.albedo.intensity = 0.75 * (1 - g) * earthFill;

    // Horizon haze near the pad only. The Fog object is never detached (see
    // the field comment): above the haze layer its distances are pushed out of
    // range instead, which leaves the USE_FOG define — and therefore every
    // compiled program — untouched for the whole flight.
    this.fog.color.copy(sky.color).lerp(this.hazeColor, 0.35 * sky.dayFactor);
    if (sky.fogFar > 0) {
      this.fog.near = sky.fogNear;
      this.fog.far = sky.fogFar;
    } else {
      this.fog.near = FOG_OFF_NEAR;
      this.fog.far = FOG_OFF_FAR;
    }

    // Sun placement: always close to the focus point, with a tight shadow
    // frustum around it. A directional light's direction is `position −
    // target`, so putting the light 2 km from the pad instead of 10 000 km
    // down the sun vector does not change the lighting by so much as a bit.
    //
    // `castShadow` deliberately never changes. It feeds NUM_DIR_LIGHT_SHADOWS,
    // which is part of the program cache key, so flipping it mid-ascent
    // recompiles every lit material in the scene — the same multi-frame hitch
    // that detaching the fog used to cause. What `shadowOn` gates is the only
    // part that actually costs per-frame time: re-rendering the shadow map.
    const d = Math.max(2000, this.shadowRadius * 6);
    this.sun.position.copy(this.shadowPos).addScaledVector(sd, d);
    this.sun.target.position.copy(this.shadowPos);
    const cam = this.sun.shadow.camera;
    cam.left = -this.shadowRadius; cam.right = this.shadowRadius;
    cam.top = this.shadowRadius; cam.bottom = -this.shadowRadius;
    cam.near = 1; cam.far = d * 2.2;
    cam.updateProjectionMatrix();
    // One forced pass on the first frame allocates the depth texture: sampling
    // a never-rendered shadow map is what produces the "mismatch between
    // texture format and sampler type" GL errors.
    if (this.shadowOn || !this.shadowPrimed) {
      this.shadowPrimed = true;
      this.renderer.shadowMap.needsUpdate = true;
    }
    // A map no longer re-rendered keeps its last pass's light matrix, in that
    // frame's scene axes. The origin has moved with the vehicle since, so a
    // vehicle that left the pad region while the map was last drawn at the pad
    // (a replay sought from the first seconds to later, a camera switched away
    // during liftoff) would read the pad-time map: the tower's or its own
    // pad-time shadow, as a smear on the stage. Off the region nothing is in a
    // shadow this map can cast. A uniform, so no program recompiles.
    this.sun.shadow.intensity = this.shadowOn ? 1 : 0;
    this.sun.target.updateMatrixWorld();
    this.updateMarker(frame, vehicleSize);
  }

  /**
   * Set the clear colour so the sky still looks like `sky.color` after the
   * output pass.
   *
   * The clear colour is the sky: the only thing behind the planet, the pad and
   * the vehicle. Drawing straight to the canvas it was written out untouched,
   * because a clear is not a fragment and no tone mapping runs on it — the
   * colours in `sky.ts` are literally what reached the screen, and they were
   * tuned that way. Once the frame goes through a render target the clear ends
   * up in the linear buffer with everything else and the output pass ACES-maps
   * it, which lifts the midtones hard: the noon sky came out pale and washed.
   *
   * So the clear colour is the one that ACES maps ONTO the authored sky, found
   * by inverting the tone curve. Everything else in the scene is unaffected —
   * it was always tone-mapped, and still is, once. It reaches the target as
   * `scene.background`, the same object, changed in place (see the composer in
   * the constructor for why not `setClearColor`).
   */
  private setSkyClearColor(sky: SkyState): void {
    const c = sky.color;
    const key = `${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)},${sky.exposure.toFixed(3)}`;
    if (key !== this.clearKey) {
      this.clearKey = key;
      inverseACES(c, sky.exposure, this.clearColor);
    }
  }

  render(): void {
    this.composer.render();
  }

  /**
   * Pay every one-off rendering cost of a freshly built mission up front, while
   * the user is still looking at the vehicle on the pad, instead of as a
   * multi-frame hitch part-way up the ascent.
   *
   * Two separate costs are involved.
   *
   * `renderer.compile` walks the scene with `traverse` (not `traverseVisible`),
   * so it builds the shader program of every material, including the plumes and
   * the ground smoke that are hidden until ignition. It must run with the
   * environment probe already attached — `scene.environment` is part of the
   * program cache key, so compiling with it null would build the whole scene in
   * its no-env variant and recompile each material on first draw. The probe is
   * therefore created in the constructor.
   *
   * What `compile` does *not* do is build the per-material uniform list, bind
   * the vertex attributes or upload the geometry buffers; three does that the
   * first time a mesh is really drawn. Every plume, nozzle glow, ignition flash
   * and ground-smoke puff becomes visible within one frame of each other at
   * ignition, and that frame measured 19.5 ms of CPU time (draw calls 81 → 114)
   * — over a dropped frame, right at T-3 s. So draw one throwaway frame with
   * everything forced visible, clipped by the scissor box to a single pixel so
   * the fill cost is nil and nothing reaches the screen (this runs inside
   * `setupViews`, before the next animation frame paints).
   */
  prewarm(): void {
    // Compile with the composer's target bound. `compile` builds each program
    // for whatever render target is current, and the tone-mapping and
    // colour-space defines differ between the canvas and a linear target — so
    // compiling against the canvas would produce the one variant the app never
    // draws, and every material would be compiled a second time on first use.
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => { if (!o.visible) { o.visible = true; hidden.push(o); } });
    const scissorTest = this.renderer.getScissorTest();
    this.renderer.getScissor(this.prevScissor);
    this.renderer.setScissor(0, 0, 1, 1);
    this.renderer.setScissorTest(true);
    // The shadow pass has to run on this frame, not be suppressed: sampling a
    // shadow map whose depth texture has never been rendered is what raises
    // `GL_INVALID_OPERATION: mismatch between texture format and sampler type`.
    // The focus region is still at its defaults here, which does not matter —
    // the first real `update` re-aims the shadow camera and re-renders it.
    this.renderer.shadowMap.needsUpdate = true;
    // through the composer, for the same reason `compile` is: this throwaway
    // frame has to exercise the programs the real frames use
    this.composer.render();
    this.shadowPrimed = true;
    this.renderer.setScissorTest(scissorTest);
    const s = this.prevScissor;
    this.renderer.setScissor(s.x, s.y, s.z, s.w);
    for (const o of hidden) o.visible = false;
    // Leave a complete image in the drawing buffer. `prewarm` is called from a
    // DOM event handler (a panel change), not from inside the animation frame,
    // so the compositor can pick the buffer up before the next real frame is
    // drawn; with `preserveDrawingBuffer` off, a buffer in which only one pixel
    // was written is undefined everywhere else.
    this.render();
  }

  /**
   * Release the GPU resources owned by the scene itself. SceneManager currently
   * lives for the lifetime of the app, so nothing calls this yet; it exists so
   * that the wave-2 recorder can tear a scene down without leaking the PMREM
   * render target, the environment canvas texture or the Earth/atmosphere
   * shaders. Per-mission resources are owned by RocketView / LaunchPadView and
   * disposed in `setupViews`.
   */
  dispose(): void {
    this.scene.environment = null;
    this.envRT?.dispose();
    this.envRT = null;
    this.envTex.dispose();
    this.pmrem.dispose();
    this.earthMat.dispose();
    this.atmoMat.dispose();
    this.starsMat.dispose();
    this.markerMat.dispose();
    this.markerTex.dispose();
    this.earthMesh.geometry.dispose();
    this.atmoMesh.geometry.dispose();
    this.stars.geometry.dispose();
    if (this.cloudMesh) {
      this.cloudMesh.geometry.dispose();
      const cm = this.cloudMesh.material as THREE.MeshLambertMaterial;
      cm.alphaMap?.dispose();
      cm.dispose();
    }
    for (const u of ['dayMap', 'nightMap', 'specMap', 'normalMap'] as const) {
      const tex = this.earthMat.uniforms[u]?.value;
      if (tex instanceof THREE.Texture) tex.dispose();
    }
    // the composer owns both swap targets and every pass's own buffers
    this.composer.dispose();
    this.scene.clear();
  }
}


export function loadEarthTextures(base: string): Promise<EarthTextures> {
  const loader = new THREE.TextureLoader();
  const load = (name: string) => new Promise<THREE.Texture | null>((resolve) => {
    loader.load(`${base}textures/${name}`, (t) => { t.anisotropy = 4; resolve(t); }, undefined, () => resolve(null));
  });
  return Promise.all([
    // Colour, night lights and clouds at 4096 × 2048 (about 10 km a texel at
    // the equator): from low orbit and on the way up the 2048 maps were
    // visibly soft. Specular and relief stay at 2048, where it does not show.
    load('earth_atmos_4096.jpg'), load('earth_lights_4096.jpg'), load('earth_specular_2048.jpg'),
    load('earth_normal_2048.jpg'), load('earth_clouds_4096.jpg'),
  ]).then(
    ([day, night, spec, normal, clouds]) => ({
      day: day ?? proceduralTexture('#2a5ea8', '#3f7a3a'),
      night: night ?? proceduralTexture('#000000', '#000000'),
      spec: spec ?? proceduralTexture('#ffffff', '#000000'),
      // A normal map holds vectors, not colour: it must stay in the no-transfer
      // colour space or every slope is decoded through the sRGB curve.
      normal,
      clouds,
    }),
  );
}

/**
 * three's ACES filmic curve, in JS, exactly as `tonemapping_pars_fragment`
 * compiles it: the two colour-space matrices around the RRT+ODT rational fit.
 */
function acesForward(r: number, g: number, b: number, exposure: number, out: [number, number, number]): void {
  const k = exposure / 0.6;
  const x = r * k, y = g * k, z = b * k;
  // ACESInputMat. The GLSL constructor takes COLUMNS, so these are its rows —
  // each one sums to 1, which is the check that they have been transposed.
  let ir = 0.59719 * x + 0.35458 * y + 0.04823 * z;
  let ig = 0.07600 * x + 0.90834 * y + 0.01566 * z;
  let ib = 0.02840 * x + 0.13383 * y + 0.83777 * z;
  const fit = (v: number): number => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  ir = fit(ir); ig = fit(ig); ib = fit(ib);
  // ACESOutputMat
  out[0] = clamp01(1.60475 * ir - 0.53108 * ig - 0.07367 * ib);
  out[1] = clamp01(-0.10208 * ir + 1.10813 * ig - 0.00605 * ib);
  out[2] = clamp01(-0.00327 * ir - 0.07276 * ig + 1.07602 * ib);
}

const acesTmp: [number, number, number] = [0, 0, 0];

/**
 * Invert `acesForward`: find the linear colour the curve maps onto `target`.
 *
 * The curve mixes the channels through two matrices, so there is no per-channel
 * closed form, but it is monotone and close to a gain over this range — the
 * ratio iteration below lands within a thousandth in a handful of steps, and it
 * runs at most once per sky-colour change, not per frame. Targets at or above
 * the curve's saturation point have no pre-image and are left at the largest
 * value that does.
 */
function inverseACES(target: THREE.Color, exposure: number, out: THREE.Color): THREE.Color {
  const t = [Math.min(target.r, 0.995), Math.min(target.g, 0.995), Math.min(target.b, 0.995)];
  let r = t[0], g = t[1], b = t[2];
  // 40 damped steps: the blue of a noon sky has to travel from 0.87 to about
  // 2.0 (ACES compresses hard up there), and a dozen steps stopped 2 % short —
  // visible as a slightly warm sky. It runs on a sky-colour change, not a frame.
  for (let i = 0; i < 40; i++) {
    acesForward(r, g, b, exposure, acesTmp);
    const dr = acesTmp[0] > 1e-6 ? t[0] / acesTmp[0] : 1;
    const dg = acesTmp[1] > 1e-6 ? t[1] / acesTmp[1] : 1;
    const db = acesTmp[2] > 1e-6 ? t[2] / acesTmp[2] : 1;
    if (Math.abs(dr - 1) < 1e-4 && Math.abs(dg - 1) < 1e-4 && Math.abs(db - 1) < 1e-4) break;
    // damped, so a channel that overshoots on one step does not oscillate
    r = Math.max(0, r * (1 + 0.75 * (dr - 1)));
    g = Math.max(0, g * (1 + 0.75 * (dg - 1)));
    b = Math.max(0, b * (1 + 0.75 * (db - 1)));
  }
  return out.setRGB(r, g, b, THREE.LinearSRGBColorSpace);
}

/** Flat tangent-space normal (0, 0, 1), for when the relief map is missing. */
function flatNormalTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 2;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgb(128,128,255)';
  g.fillRect(0, 0, 2, 2);
  const t = new THREE.CanvasTexture(c);
  t.userData.shared = true;
  return t;
}

/** Fallback texture when the image files are missing (stylised ocean/land noise). */
function proceduralTexture(ocean: string, land: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = ocean;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = land;
  for (let i = 0; i < 60; i++) {
    const u = hash11(i * 1.9);
    const v = hash11(i * 4.3 + 11);
    g.beginPath();
    g.ellipse(u * 512, 40 + v * 180, 20 + u * 60, 10 + v * 30, u * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
