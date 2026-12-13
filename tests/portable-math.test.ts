import { expect, it } from 'vitest';
import { sin, cos } from '../src/numerics/trig';
import { pow } from '../src/numerics/pow';
import { asin, acos, atan, atan2 } from '../src/numerics/inverse';
import { log, exp } from '../src/numerics/log-exp';

/**
 * Recorded from native Math in Node 22.23.3 (V8 12.4.254.21-node.57, Linux x64).
 * To regenerate in that runtime, evaluate the individual calls below on Math
 * and print `await fingerprints(Math)`. Keep these references independent of
 * the portable functions and of whichever engine happens to run the test.
 */
it('matches V8 on inputs where the system libm differed by one ulp', () => {
  expect(sin(0.48)).toBe(0.46177917554148284);
  expect(cos(0.1)).toBe(0.9950041652780257);
  expect(asin(0.32)).toBe(0.32572948729463014);
  expect(acos(0.05)).toBe(1.5207754699891267);
  expect(atan(0.23)).toBe(0.2260683879938839);
  expect(atan2(0.07, 0.7)).toBe(0.09966865249116205);
  expect(log(0.09)).toBe(-2.407945608651872);
  expect(exp(0.27)).toBe(1.3099644507332475);
  expect(pow(0.1, 0.7)).toBe(0.19952623149688797);
});

async function digest(values: number[]): Promise<string> {
  const view = new DataView(new ArrayBuffer(8 * values.length));
  // Big-endian binary64 preserves signed zeros. JS leaves the NaN payload unspecified.
  values.forEach((value, i) => {
    if (Number.isNaN(value)) view.setBigUint64(8 * i, 0x7ff8000000000000n);
    else view.setFloat64(8 * i, value);
  });
  const hash = await crypto.subtle.digest('SHA-256', view.buffer);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const portable = { sin, cos, asin, acos, atan, atan2, pow, log, exp };

async function fingerprints(m: typeof portable) {
  const bothSigns = (xs: number[]) => xs.flatMap(x => [x, -x]);
  const edges = [NaN, ...bothSigns([
    0, Number.MIN_VALUE, 2.225073858507201e-308, 2.2250738585072014e-308,
    1e-30, 1e-8, 0.5, 0.9999999999999999, 1, 1.0000000000000002, 2, 3,
    1e20, Number.MAX_VALUE, Infinity,
  ])];
  const grid = Array.from({ length: 1025 }, (_, i) => (i - 512) / 513);
  const unit = [...edges, ...grid];
  const angles = [...unit, ...bothSigns([
    0.7853981633974483, 1.5707963267948963, 1.5707963267948966, 1.5707963267948968,
    3.141592653589793, 4.71238898038469, 6.283185307179586, 1e6, 1e100, 1e300,
  ]), ...grid.flatMap(x => [x * 10, x * 1e4, x * 1e16])];
  const pairs = (f: (a: number, b: number) => number) => edges.flatMap(a => edges.map(b => f(a, b)));

  return {
    sin: await digest(angles.map(m.sin)),
    cos: await digest(angles.map(m.cos)),
    asin: await digest(unit.map(m.asin)),
    acos: await digest(unit.map(m.acos)),
    atan: await digest([...unit, ...grid.map(x => x * 5)].map(m.atan)),
    atan2: await digest([...pairs(m.atan2), ...grid.map(x => m.atan2(x, x * x - 0.5))]),
    log: await digest([...edges, ...grid.map(x => 1 + x)].map(m.log)),
    exp: await digest([...unit, ...grid.map(x => x * 746), -746, -745, -709, 709.782712893384, 710].map(m.exp)),
    pow: await digest([
      ...pairs(m.pow), ...grid.flatMap(x => [m.pow(1 + x, x * 7), m.pow(1 + x, 1 / 3)]),
      ...[-1075, -1074, -1022, 1023, 1024].map(y => m.pow(2, y)),
      m.pow(1.0000000000000002, 1e16), m.pow(-1, Number.MAX_SAFE_INTEGER),
    ]),
  };
}

it('matches the V8 binary64 results across the grid, boundaries and special values', async () => {
  expect(await fingerprints(portable)).toEqual({
    sin: '36299212bef2e3dfcd8b00ccfff4e32358fbaf2a51ee901104b657b33b24493d',
    cos: '0e124a654f60635e73a1b8e743300c47d14cad24ed3876f86fffebebeb61606f',
    asin: 'ca9e0ced40ce92bc9ca39c9209132a4b7d9afdf8542eecaa7465ab40ecf003c0',
    acos: '086524a8925ee291530e27d6494099e3ccdeec3bd82a256f6d62603709750f99',
    atan: '8f37a67f42dbddbf8b9f8fd004778e3a1b434de914a3b875eb8262e694ca218d',
    atan2: 'b4e42aff3066c24ef2dfd91f19ecdbda380d3ee965a531d63333da579532d6fc',
    log: 'a0114e99288e8df1046e9cfff7e67897aed14ca609341b685b23ef0805f690e6',
    exp: '4c962617d000ebe4ef9b5abf36545245799da8e00ca4746bcac7cc3112453dcf',
    pow: '3e070966d12a8322a3d59076833d77a6c530cc825b2ec1305bcb26ca351d1fbd',
  });
});
