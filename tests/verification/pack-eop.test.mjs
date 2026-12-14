import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packEop } from '../../scripts/pack-eop.mjs';

const table = JSON.parse(readFileSync(new URL('../../public/data/earth-orientation.json', import.meta.url))).data;
const codeOf = data => `export const data = /*#__PURE__*/ JSON.parse(${JSON.stringify(JSON.stringify(data))});
export default { data };`;

test('the compiled snapshot reproduces every daily value and both exports share it', async () => {
  const code = codeOf(table);
  const packed = packEop(code);
  assert.ok(packed.length < code.length);
  const result = await import('data:text/javascript;base64,' + Buffer.from(packed).toString('base64'));
  assert.equal(result.default.data, result.data);
  assert.deepEqual(result.data, table);
  for (const k of ['dut1', 'xp', 'yp']) {
    assert.ok(table[k].every((x, i) => Object.is(result.data[k][i], x)));
  }
});

test('unsupported precision, missing days and a new module format leave the original intact', () => {
  assert.equal(packEop('export default {}'), undefined);
  assert.equal(packEop(codeOf({ ...table, extra: 1 })), undefined);
  // Serialize the negative zero explicitly since JSON.stringify normalizes it.
  const source = codeOf(table).replace('[' + table.dut1[0] + ',', '[-0,');
  assert.match(source, /\[-0,/);
  assert.equal(packEop(source), undefined);
  for (const key of ['dut1', 'xp', 'yp']) {
    for (const v of [0.123456, null, 1e17]) {
      const col = [...table[key]];
      col[15] = v;
      assert.equal(packEop(codeOf({ ...table, [key]: col })), undefined);
    }
    assert.equal(packEop(codeOf({ ...table, [key]: table[key].slice(1) })), undefined);
  }
});

test('unsafe second differences keep the ordinary JSON even when both daily deltas fit', () => {
  const dut1 = [...table.dut1];
  dut1.splice(0, 3, 0, 500000000000, 0);
  assert.equal(packEop(codeOf({ ...table, dut1 })), undefined);
});

test('printable packing preserves sign and multicharacter deltas and declines unsafe zigzag values', async () => {
  const ints = Array.from({ length: 4200 }, (_, i) => (i % 2 ? 1 : -1) * Math.floor(i * i / 47) || 0);
  const t = { from: table.from, dut1: ints.map(x => x / 10000), xp: ints.map(x => x / 100000), yp: ints.map(x => -x / 100000 || 0) };
  const packed = packEop(codeOf(t));
  assert.ok(packed);
  const mod = await import('data:text/javascript;base64,' + Buffer.from(packed).toString('base64'));
  assert.deepEqual(mod.data, t);
  const big = [...table.dut1];
  big[big.length - 1] = 500000000000;
  assert.equal(packEop(codeOf({ ...table, dut1: big })), undefined);
});
