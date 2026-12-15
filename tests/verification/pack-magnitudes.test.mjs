import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packMagnitudes } from '../../scripts/pack-magnitudes.mjs';

const { source, magnitudes } = JSON.parse(readFileSync(new URL('../../src/data/standard-magnitudes.json', import.meta.url)));
const moduleOf = table => `export const source = ${JSON.stringify(source)};
export const magnitudes = /*#__PURE__*/ JSON.parse(${JSON.stringify(JSON.stringify(table))});
export default { source, magnitudes };`;

test('the compiled module preserves every catalogue number, value, source and export', async () => {
  const code = moduleOf(magnitudes);
  const packed = packMagnitudes(code);
  assert.ok(packed.length < code.length);
  const mod = await import('data:text/javascript;base64,' + Buffer.from(packed).toString('base64'));
  assert.equal(mod.default.magnitudes, mod.magnitudes);
  assert.equal(mod.source, source);
  assert.deepEqual(mod.default, { source, magnitudes });
  assert.deepEqual(Object.keys(mod.magnitudes), Object.keys(magnitudes));
  assert.ok(Object.entries(magnitudes).every(([k,v]) => Object.is(v, mod.magnitudes[k])));
});

test('a change of shape, precision or key type leaves the ordinary module in use', () => {
  assert.equal(packMagnitudes('export default {}'), undefined);
  for (const bad of [null, [], {}, {1: 9}, { ...magnitudes, '01': 5 }, { ...magnitudes, other: 2 },
    { ...magnitudes, 2: 1.01 }, { ...magnitudes, 3: null }, { ...magnitudes, 8: '3' },
    { ...magnitudes, 10: -100 }, { ...magnitudes, [Number.MAX_SAFE_INTEGER]: 1 }]) {
    assert.equal(packMagnitudes(moduleOf(bad)), undefined);
  }
  const minusZero = moduleOf(magnitudes).replace(':9.5,', ':-0,');
  assert.match(minusZero, /:-0,/);
  assert.equal(packMagnitudes(minusZero), undefined);
});
