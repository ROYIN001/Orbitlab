import { framesAt } from '../../../astro/base/frames';
import { sunState } from '../../../astro/base/sun-moon';
import { eopAt, taiToUtc, utcToTai, utcToTt } from '../../../astro/base/time';
import { parseIso } from '../../../astro/tools/calendar';
import { EOP_TABLE } from '../../../orbit/eop-table';
import { normalize } from '../../../physics/vec3';

const mapUrl = import.meta.env.BASE_URL + 'textures/earth_atmos_2048.jpg';
let cached: Promise<ImageData | null> | undefined;
async function loadMap() {
  const img = new Image();
  img.src = mapUrl;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** Orthographic view looking along the normal of B's orbit toward Earth.
 * Rotate surface directions into ITRF at the cursor time. Artistic diffuse
 * lighting, independent of the shadow calculation used by the integrator. */
export function globe(canvas: HTMLCanvasElement, utc: string, tilt: number) {
  const tai = utcToTai(parseIso(utc)), C = Math.cos(tilt), S = Math.sin(tilt);
  const ctx = canvas.getContext('2d');
  let map: ImageData | null = null, last = 0, tick = 0;
  function paint(time: number, playing = false) {
    last = time;
    if (!ctx || !map || !canvas.isConnected || (playing && performance.now() - tick < 100)) return;
    tick = performance.now();
    // Advance SI seconds on the uniform TAI scale before looking up UT1.
    const t = taiToUtc({ a: tai.a, b: tai.b + time / 86400 });
    const m = framesAt(t, eopAt(EOP_TABLE, t)).gcrfToItrf;
    const sun = normalize(sunState(utcToTt(t)).r);
    const n = playing ? 200 : 420;
    if (canvas.width !== n) canvas.width = canvas.height = n;
    const frame = ctx.createImageData(n, n), pixels = frame.data;
    const { data, width, height } = map;
    for (let j = 0; j < n; j++) {
      const row = 1 - (2 * j + 1) / n;
      for (let i = 0; i < n; i++) {
        const x = (2 * i + 1) / n - 1, z2 = 1 - x * x - row * row;
        if (z2 < 0) continue;
        const face = Math.sqrt(z2);
        const y = C * row - S * face, z = S * row + C * face;
        const lon = Math.atan2(m[3]*x + m[4]*y + m[5]*z, m[0]*x + m[1]*y + m[2]*z);
        const lat = Math.asin(Math.max(-1, Math.min(1, m[6]*x + m[7]*y + m[8]*z)));
        const col = Math.min(width - 1, Math.floor(width * (0.5 + lon / (2 * Math.PI))));
        const line = Math.min(height - 1, Math.floor(height * (0.5 - lat / Math.PI)));
        const source = (line * width + col) * 4, k = (j * n + i) * 4;
        const day = Math.sqrt(Math.max(0, sun.x*x + sun.y*y + sun.z*z));
        const rim = (1 - face) ** 3;
        const light = 0.30 + 0.94 * day;
        pixels[k] = data[source] * light * 0.82 + rim * 69 + 3;
        pixels[k+1] = data[source+1] * light + rim * 139 + 13;
        pixels[k+2] = data[source+2] * light * 1.16 + rim * 176 + 28;
        pixels[k+3] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
  }
  cached ??= loadMap().catch(() => null);
  void cached.then(data => { map = data; paint(last); });
  return paint;
}
