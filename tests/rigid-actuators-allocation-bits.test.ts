/**
 * W-L Task 3, "Then", item 2, the fix round: the six-DOF's actuator allocation held bit for bit.
 *
 * tests/fixtures/rigid/allocation-bits.json holds calls of `allocateEngineGimbals` and `allocateRcs`
 * with the whole value each returned (or the error each threw) at c2212405: calls recorded from
 * six-DOF fleet flights (falcon9/leo/50, vegac/sso/50, ariane64/gto/50) and calls made for what
 * flights seldom reach, every one run through that commit's own code. Recorder:
 * tests/fixtures/astro/evidence/wl-speed/allocation-record.test.ts.txt. A change that makes the
 * allocation faster must give back every number by its bits (the sign of a zero included), every
 * boolean, every array's length, every string, and every recorded throw with its message.
 *
 * Encoding: an entry calls fn with (the specs its `specs` index in the fixture's `engines` or `jets`,
 * ...args). Every spec, `args` and `out` is packed as { s, n, o }: s indexes `shapes` (the value's
 * structure, object keys sorted: "n" a number, "s" a string, "b" a boolean, "u" undefined, "z" null),
 * n is the base64 of the 8 big-endian bytes of the IEEE-754 bits of each number in that order, and o
 * holds its strings and booleans in that order. A recorded throw is { throws: { name, message } }.
 */
import { describe, expect, it } from 'vitest';
import { allocateEngineGimbals, allocateRcs } from '../src/physics/rigid/actuators';

type Shape = string | Shape[] | { [key: string]: Shape };
interface Packed { s: number; n: string; o?: (string | boolean)[] }
interface Entry {
  fn: 'gimbals' | 'rcs'; src: string; t?: number; why: string;
  specs: number[]; args: Packed; out?: Packed; throws?: { name: string; message: string };
}
interface Fixture { engines: Packed[]; jets: Packed[]; shapes: Shape[]; entries: Entry[] }
const FIXTURE = Object.values(import.meta.glob('./fixtures/rigid/allocation-bits.json', { import: 'default', eager: true }) as Record<string, Fixture>)[0];

const view = new DataView(new ArrayBuffer(8));
function hexOf(x: number): string { view.setFloat64(0, x); return view.getBigUint64(0).toString(16).padStart(16, '0'); }
function fromHex(h: string): number { view.setBigUint64(0, BigInt(`0x${h}`)); return view.getFloat64(0); }
/** The packed numbers as the hex digits of their bits. */
function hexesOf(text: string): string[] {
  const bytes = atob(text), out: string[] = [];
  if (bytes.length % 8 !== 0) throw new Error('packed numbers are not whole doubles');
  for (let k = 0; k < bytes.length; k += 8) {
    let h = '';
    for (let j = k; j < k + 8; j++) h += bytes.charCodeAt(j).toString(16).padStart(2, '0');
    out.push(h);
  }
  return out;
}
function packHexes(hexes: string[]): string {
  let bytes = '';
  for (const h of hexes) for (let j = 0; j < 16; j += 2) bytes += String.fromCharCode(parseInt(h.slice(j, j + 2), 16));
  return btoa(bytes);
}

/** A fresh value for every call, so that no call sees another's objects. */
function unpack(p: Packed): unknown {
  const nums = hexesOf(p.n), others = p.o ?? [];
  let ni = 0, oi = 0;
  const build = (shape: Shape): unknown => {
    if (shape === 'n') return fromHex(nums[ni++]);
    if (shape === 's' || shape === 'b') return others[oi++];
    if (shape === 'u') return undefined;
    if (shape === 'z') return null;
    if (Array.isArray(shape)) return shape.map(build);
    if (typeof shape === 'object') return Object.fromEntries(Object.keys(shape).map(k => [k, build(shape[k])]));
    throw new Error(`bad shape ${String(shape)}`);
  };
  const value = build(FIXTURE.shapes[p.s]);
  if (ni !== nums.length || oi !== others.length) throw new Error('packed value does not match its shape');
  return value;
}
function argsOf(entry: Entry): unknown[] {
  const table = entry.fn === 'gimbals' ? FIXTURE.engines : FIXTURE.jets;
  return [entry.specs.map(k => unpack(table[k])), ...(unpack(entry.args) as unknown[])];
}

/** The first difference between a recorded value and a returned one, or null; numbers by their bits. */
function firstDifference(expected: unknown, actual: unknown, path: string): string | null {
  const shown = (x: unknown) => (typeof x === 'number' ? `${hexOf(x)} (${x})` : x === undefined ? 'undefined' : JSON.stringify(x));
  if (typeof expected === 'number') {
    if (typeof actual !== 'number') return `${path}: expected the number ${shown(expected)}, got ${shown(actual)}`;
    return hexOf(actual) === hexOf(expected) ? null : `${path}: expected ${shown(expected)}, got ${shown(actual)}`;
  }
  if (expected === null || typeof expected !== 'object') return actual === expected ? null : `${path}: expected ${shown(expected)}, got ${shown(actual)}`;
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual)) return `${path}: expected an array, got ${shown(actual)}`;
    if (actual.length !== expected.length) return `${path}: expected length ${expected.length}, got ${actual.length}`;
    for (let k = 0; k < expected.length; k++) {
      const d = firstDifference(expected[k], actual[k], `${path}[${k}]`);
      if (d) return d;
    }
    return null;
  }
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return `${path}: expected an object, got ${shown(actual)}`;
  const want = Object.keys(expected).sort().join(','), have = Object.keys(actual).sort().join(',');
  if (want !== have) return `${path}: expected the keys {${want}}, got {${have}}`;
  for (const key of Object.keys(expected)) {
    const d = firstDifference((expected as Record<string, unknown>)[key], (actual as Record<string, unknown>)[key], `${path}.${key}`);
    if (d) return d;
  }
  return null;
}

function check(entry: Entry): string | null {
  const args = argsOf(entry);
  let out: unknown;
  try {
    out = entry.fn === 'gimbals'
      ? allocateEngineGimbals(...(args as Parameters<typeof allocateEngineGimbals>))
      : allocateRcs(...(args as Parameters<typeof allocateRcs>));
  } catch (error) {
    if (!entry.throws) return `threw ${(error as Error).name}: ${(error as Error).message}`;
    const { name, message } = error as Error;
    return name === entry.throws.name && message === entry.throws.message ? null
      : `expected the throw ${entry.throws.name}: ${entry.throws.message}, got ${name}: ${message}`;
  }
  if (entry.throws) return `expected the throw ${entry.throws.name}: ${entry.throws.message}, returned instead`;
  return firstDifference(unpack(entry.out!), out, 'out');
}

describe('the six-DOF allocation, bit for bit against c2212405', () => {
  it('keeps every encoded double exactly (-0, the smallest subnormal and the limits among them)', () => {
    for (const x of [0, -0, 5e-324, -5e-324, Number.MIN_VALUE, Number.MAX_VALUE, -Number.MAX_VALUE, Infinity, -Infinity, 1, -1, 0.1, Math.PI]) {
      expect(Object.is(fromHex(hexOf(x)), x)).toBe(true);
    }
    expect(Number.isNaN(fromHex(hexOf(NaN)))).toBe(true);
    expect(hexOf(-0)).toBe('8000000000000000');
    expect(hexesOf(packHexes(['8000000000000000', '0000000000000001', '7ff0000000000000']))).toEqual(['8000000000000000', '0000000000000001', '7ff0000000000000']);
    let numbers = 0;
    const packed = [...FIXTURE.engines, ...FIXTURE.jets, ...FIXTURE.entries.flatMap(e => (e.out ? [e.args, e.out] : [e.args]))];
    for (const p of packed) {
      const hexes = hexesOf(p.n);
      for (const h of hexes) expect(hexOf(fromHex(h))).toBe(h);
      expect(packHexes(hexes)).toBe(p.n);
      numbers += hexes.length;
      unpack(p);
    }
    expect(numbers).toBeGreaterThan(10_000);
  });

  it('holds the cases the brief asks for', () => {
    const of = (fn: Entry['fn'], pred: (e: Entry) => boolean) => FIXTURE.entries.filter(e => e.fn === fn && pred(e)).length;
    for (const fn of ['gimbals', 'rcs'] as const) {
      for (const flight of ['falcon9/leo/50', 'vegac/sso/50', 'ariane64/gto/50']) expect(of(fn, e => e.src === flight), `${fn} ${flight}`).toBeGreaterThan(0);
      expect(of(fn, e => e.why === 'made'), fn).toBeGreaterThanOrEqual(150);
      const saturated = (e: Entry) => !!e.out && (unpack(e.out) as { saturated: boolean }).saturated === true;
      expect(of(fn, saturated)).toBeGreaterThan(0);
      expect(of(fn, e => !!e.out && !saturated(e))).toBeGreaterThan(0);
      expect(of(fn, e => !!e.throws)).toBeGreaterThan(0);
    }
  });

  for (const fn of ['gimbals', 'rcs'] as const) {
    it(`${fn === 'gimbals' ? 'allocateEngineGimbals' : 'allocateRcs'} returns every recorded value bit for bit`, () => {
      const failures: string[] = [];
      let checked = 0;
      FIXTURE.entries.forEach((entry, index) => {
        if (entry.fn !== fn) return;
        checked++;
        const d = check(entry);
        if (d) failures.push(`entry ${index} (${entry.fn}, ${entry.src}${entry.t !== undefined ? ` at t=${entry.t} s` : ''}): ${d}`);
      });
      expect(checked).toBeGreaterThan(0);
      expect(failures.slice(0, 20), `${failures.length} of ${checked} ${fn} entries differ`).toEqual([]);
    });
  }
});
