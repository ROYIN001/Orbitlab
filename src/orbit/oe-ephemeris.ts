/** OE-5 only. Geometric GCRF position differences from the base models,
 * sampled from JPL DE421. See tests/fixtures/astro/sun-moon/make_oe5_offsets.py.
 * The tables also cover the end of a 48-hour transfer begun in December 2040. */
import type { Jd2 } from '../astro/base/time';
import type { Vec3 } from '../physics/vec3';
import data from './oe5-offsets.json';

type Body = 'sun' | 'moon';
const cache: Partial<Record<Body, Int32Array>> = {};

/** Interleaved x,y,z in metres. Predict in integer units, then rescale. */
function unpack({ first, weights, encoded, unit }: typeof data.sun) {
  const bytes = atob(encoded);
  const v = new Int32Array(first.length + bytes.length);
  v.set(first);
  for (let i = first.length; i < v.length; i++) {
    let sum = 0;
    for (let j = 0; j < weights.length; j++) sum += weights[j] * v[i - 3 * (j + 1)];
    const value = bytes.charCodeAt(i - first.length);
    v[i] = Math.floor((sum + 128) / 256) + (value >= 128 ? value - 256 : value);
  }
  for (let i = 0; i < v.length; i++) v[i] *= unit;
  return v;
}

// Barycentric weights for the sixteen equally spaced knots -7,...,8.
// The interpolated instant is always in the central interval.
const weights = [1,-15,105,-455,1365,-3003,5005,-6435,6435,-5005,3003,-1365,455,-105,15,-1];

export function refinePosition(tt: Jd2, body: Body, r: Vec3): Vec3 {
  const days = (tt.a - data.start) + tt.b;
  if (!(days >= 0 && days <= data.days)) throw new RangeError('Outside OE-5 ephemeris');
  const table = data[body], v = cache[body] ??= unpack(table);
  const index = days / table.spacing, k = Math.floor(index), u = index - k;
  let x = 0, y = 0, z = 0, sum = 0;
  for (let j = 0; j < weights.length; j++) {
    const i = 3 * (k + 1 + j); // table starts eight intervals before 2019
    if (u === 0 && j === 7) return { x: r.x + v[i], y: r.y + v[i+1], z: r.z + v[i+2] };
    const w = weights[j] / (u - (j - 7));
    x += w * v[i]; y += w * v[i+1]; z += w * v[i+2];
    sum += w;
  }
  return { x: r.x + x / sum, y: r.y + y / sum, z: r.z + z / sum };
}
