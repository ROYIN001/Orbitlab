/**
 * 2D equirectangular orbital map: ground track, predicted and target orbits,
 * day/night terminator, launch site and stage impact points.
 */
import type { Simulation } from '../physics/simulation';
import { propagateKepler, stateFromElements, elementsFromState, wrapPi } from '../physics/orbital';
import type { Vec3 } from '../physics/vec3';
import { OMEGA_EARTH, RAD, DEG, R_EARTH } from '../physics/constants';
import { geodeticFromEcef } from '../astro/base/geodesy';
import { sunTrack } from '../astro/base/ltan';
import { jd2 } from '../astro/base/time';
import { tableEop } from '../orbit/eop-table';
import { t } from '../i18n';
import { CANVAS_SANS } from './web-fonts';

/** The map's legend, colour then i18n key; the telemetry panel's ground-track card writes it as text. */
export const MAP_LEGEND: ReadonlyArray<readonly [string, string]> = [['#7ddba0', 'map.site'], ['#efa47e', 'map.groundTrack'],
  ['rgba(255,255,255,0.8)', 'map.predicted'], ['#8be5cd', 'map.target'], ['#ffd28a', 'map.subsolar'], ['#ff6b6b', 'map.impact']];

/** The Sun of date from the cheap route on the app's one Earth-orientation table (src/astro/base/ltan.ts `sunTrack`), as the Orbit tools take it. */
const sunNow = sunTrack(tableEop);

/**
 * Geodetic latitude and longitude (rad) of an inertial position, the longitude counted from the sidereal angle
 * `theta`: where the map puts a point over the WGS-84 ground (the latitude does not depend on the turn).
 */
function latLonAt(r: Vec3, theta: number): { lat: number; lon: number } {
  const g = geodeticFromEcef(r);
  return { lat: g.lat, lon: wrapPi(g.lon - theta) };
}

export class OrbitalMap {
  private canvas: HTMLCanvasElement;
  private img: HTMLImageElement | null = null;
  private targetPts: { lat: number; lon: number }[] = [];
  private targetForSim: Simulation | null = null;
  /** ground track accumulated from the telemetry buffer (see `draw`) */
  private trackPts: { lat: number; lon: number }[] = [];
  private trackForSim: Simulation | null = null;
  private trackSeen = 0;
  private trackRevision = -1;
  /** the last `draw`, repeated once the picture has loaded */
  private redraw: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, imageUrl: string) {
    this.canvas = canvas;
    const img = new Image();
    // a map drawn before its picture arrived is drawn again with it at once, not at some later frame: a page whose frames stop (a screenshot) kept the bare grid
    img.onload = () => { this.img = img; this.redraw?.(); this.redraw = null; };
    img.src = imageUrl;
  }

  private xy(lat: number, lon: number, w: number, h: number): [number, number] {
    return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h];
  }

  private polyline(g: CanvasRenderingContext2D, pts: { lat: number; lon: number }[], w: number, h: number, color: string, dash: number[] = [], width = 1.5): void {
    if (pts.length < 2) return;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.beginPath();
    let prev: [number, number] | null = null;
    for (const p of pts) {
      const [x, y] = this.xy(p.lat, p.lon, w, h);
      if (prev && Math.abs(x - prev[0]) > w / 2) g.moveTo(x, y);
      else if (prev) g.lineTo(x, y);
      else g.moveTo(x, y);
      prev = [x, y];
    }
    g.stroke();
    g.setLineDash([]);
  }

  /**
   * `bottomInset` is the measured height of the phase-narration band over the
   * viewport (main.ts publishes it). The legend is lifted above it, so the two
   * never sit on top of each other whatever the language does to the
   * narration's height. `legend = false` leaves the legend out (a small map
   * that writes it beside the canvas).
   */
  draw(sim: Simulation | null, siteLat: number, siteLon: number, bottomInset = 0, legend = true): void {
    if (!this.img) this.redraw = () => this.draw(sim, siteLat, siteLon, bottomInset, legend);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (W === 0 || H === 0) return;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
    }
    const g = this.canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#070b11';
    g.fillRect(0, 0, W, H);
    // fit a 2:1 map into the canvas
    const mw = Math.min(W, H * 2), mh = mw / 2;
    const ox = (W - mw) / 2, oy = (H - mh) / 2;
    g.save();
    g.translate(ox, oy);
    if (this.img) g.drawImage(this.img, 0, 0, mw, mh);
    else { g.fillStyle = '#123'; g.fillRect(0, 0, mw, mh); }
    // graticule
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 1;
    for (let lon = -150; lon <= 150; lon += 30) { const [x] = this.xy(0, lon, mw, mh); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, mh); g.stroke(); }
    for (let lat = -60; lat <= 60; lat += 30) { const [, y] = this.xy(lat, 0, mw, mh); g.beginPath(); g.moveTo(0, y); g.lineTo(mw, y); g.stroke(); }
    const jd = sim ? sim.julianDate() : 2461000;
    const theta = sim ? sim.state.theta : 0;
    // night shading: for each column, compute the terminator latitude
    const sun = sunNow(jd2(jd));
    const subLat = Math.asin(sun.z);
    const subLon = ((Math.atan2(sun.y, sun.x) - theta) * RAD + 540) % 360 - 180;
    g.fillStyle = 'rgba(0,0,10,0.45)';
    g.beginPath();
    const cols = 180;
    // night polygon: points where the sun elevation is negative
    for (let i = 0; i <= cols; i++) {
      const lon = -180 + (360 * i) / cols;
      const dl = (lon - subLon) * DEG;
      // terminator: tan(lat) = -cos(dl) / tan(subLat)  (solve cos(zenith)=0)
      //
      // `atan`, not `atan2`: the quotient is one number and its arctangent is
      // the latitude, in ±90° as a latitude must be. `atan2(-cos dl, tan δ)`
      // returns the angle of the *vector*, which for a southern solar
      // declination (tan δ < 0 — i.e. from the September equinox to the March
      // one, half of every year) lands in the second or third quadrant: past
      // ±90°, off the map, and the night polygon was drawn inside out.
      const tanDec = Math.abs(Math.tan(subLat)) < 1e-6 ? (subLat < 0 ? -1e-6 : 1e-6) : Math.tan(subLat);
      const latT = Math.atan(-Math.cos(dl) / tanDec) * RAD;
      const [x, y] = this.xy(latT, lon, mw, mh);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    // close over the dark pole (north if subsolar latitude is south)
    const darkPoleY = subLat > 0 ? mh : 0;
    g.lineTo(mw, darkPoleY);
    g.lineTo(0, darkPoleY);
    g.closePath();
    g.fill();
    // sub-solar point
    { const [x, y] = this.xy(subLat * RAD, subLon, mw, mh); g.fillStyle = '#ffd28a'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
    // launch site
    { const [x, y] = this.xy(siteLat, siteLon, mw, mh); g.strokeStyle = '#7ddba0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.stroke(); }
    if (sim) {
      // target orbit ground track (computed once per mission)
      if (this.targetForSim !== sim) {
        this.targetForSim = sim;
        this.targetPts = [];
        const tg = sim.plan.target;
        const raan = tg.raan ?? sim.plan.raanExpected;
        const st = stateFromElements(tg.a, tg.e, tg.inclination, raan, tg.argp, 0);
        const el = elementsFromState(st.r, st.v);
        const T = Math.min(el.period, 86400 * 1.5);
        const steps = 240;
        for (let k = 0; k <= steps; k++) {
          const dt = (T * k) / steps;
          const p = propagateKepler(st.r, st.v, dt);
          const ll = latLonAt(p.r, sim.plan.gmst0 + OMEGA_EARTH * dt);
          this.targetPts.push({ lat: ll.lat * RAD, lon: ll.lon * RAD });
        }
      }
      this.polyline(g, this.targetPts, mw, mh, 'rgba(139,229,205,0.8)', [6, 4], 1.5);
      // Ground track from telemetry, appended in place rather than rebuilt.
      // `filter().map()` over the whole buffer allocated two arrays of up to
      // twenty thousand objects on every animation frame the map was open; the
      // A compaction can happen while another camera is open, and the buffer
      // can grow back before the map is drawn again. Its generation catches
      // that case even when the sample count did not visibly shrink.
      const tel = sim.telemetry;
      if (this.trackForSim !== sim || tel.length < this.trackSeen || this.trackRevision !== sim.telemetryRevision) {
        this.trackForSim = sim;
        this.trackPts = [];
        this.trackSeen = 0;
        this.trackRevision = sim.telemetryRevision;
      }
      for (let i = this.trackSeen; i < tel.length; i++) {
        const smp = tel[i];
        if (smp.t < 0) continue;
        const last = this.trackPts[this.trackPts.length - 1];
        // a quarter of a pixel on a 1440-wide map: below this the points are
        // the same place and only cost stroke time
        if (!last || Math.abs(smp.lat - last.lat) > 0.05 || Math.abs(smp.lon - last.lon) > 0.05) {
          this.trackPts.push({ lat: smp.lat, lon: smp.lon });
        }
      }
      this.trackSeen = tel.length;
      this.polyline(g, this.trackPts, mw, mh, '#efa47e', [], 2);
      // predicted orbit (1 period ahead)
      const el = sim.state.elements;
      if (el.e < 1 && el.periapsisAlt > -R_EARTH * 0.5) {
        const pts: { lat: number; lon: number }[] = [];
        const T = Math.min(el.period, 86400 * 1.5);
        const steps = 200;
        for (let k = 0; k <= steps; k++) {
          const dt = (T * k) / steps;
          const p = propagateKepler(sim.state.r, sim.state.v, dt);
          // under the ground: below the WGS-84 ellipsoid (group (b); the base's height, no turn, on the display)
          if (geodeticFromEcef(p.r).h < 0) break;
          const ll = latLonAt(p.r, theta + OMEGA_EARTH * dt);
          pts.push({ lat: ll.lat * RAD, lon: ll.lon * RAD });
        }
        this.polyline(g, pts, mw, mh, 'rgba(255,255,255,0.7)', [3, 4], 1.2);
      }
      // debris
      for (const d of sim.debris) {
        const kind = d.visual.kind;
        if (kind === 'fairing') continue;
        // C01: what Vostok-1's return leaves is not a stage: no markers for the module's pieces, the hatch and the
        // seat, the module only while it is whole; Gagarin on his own in his suit's orange
        if (kind === 'imFragment' || kind === 'hatch' || kind === 'seat' || (kind === 'instrumentModule' && !d.alive)) continue;
        // A piece that has come down is on the ground, and the ground turns
        // with the Earth: its frozen ECI position does not, so the marker for a
        // landed booster used to crawl west at 15°/hour, away from the pad it
        // had just landed on. The recorded impact point is the ground-fixed
        // answer.
        // (`impact` is recorded in degrees, `latLonAt` returns radians)
        const ll = !d.alive && d.impact ? { lat: d.impact.lat * DEG, lon: d.impact.lon * DEG } : latLonAt(d.r, theta);
        const [x, y] = this.xy(ll.lat * RAD, ll.lon * RAD, mw, mh);
        if (kind === 'pilot') {
          g.fillStyle = '#e8641e';
          g.strokeStyle = '#fff';
          g.lineWidth = 1.5;
          g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); g.stroke();
          continue;
        }
        g.fillStyle = d.outcome === 'landed' ? '#7ddba0' : d.alive ? '#efa47e' : '#ff6b6b';
        g.beginPath();
        g.rect(x - 3, y - 3, 6, 6);
        g.fill();
      }
      // vehicle
      const [x, y] = this.xy(sim.state.lat, sim.state.lon, mw, mh);
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#8be5cd'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke();
    }
    if (!legend) { g.restore(); return; }
    // legend
    g.font = `11px ${CANVAS_SANS}`;
    // keep the legend clear of the narration band below the canvas
    let ly = Math.min(mh - 12, H - bottomInset - oy - 12);
    for (const [c, key] of MAP_LEGEND) {
      const label = t(key);
      g.fillStyle = 'rgba(8,12,18,0.72)';
      g.fillRect(6, ly - 10, g.measureText(label).width + 26, 15);
      g.fillStyle = c; g.fillRect(10, ly - 7, 10, 8);
      g.fillStyle = '#fff'; g.fillText(label, 26, ly + 1);
      ly -= 17;
    }
    g.restore();
  }
}
