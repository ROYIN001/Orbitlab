import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wlCondition, acceptsWL } from '../browser/t1/wl-recheck.mjs';

const read = file => JSON.parse(readFileSync(new URL('../fixtures/' + file, import.meta.url)));
const original = read('t1/requests.json').workers.recheck.messages[0];
const current = { ...original, results: [read('recheck/results.orbitlab-results.json')] };
const records = read('recheck/expected.json').records;

for (const [row, request, digest] of [
  ['recheck', original, '8c066a0e865c201f0ab0a503164c73a93c9d1115377e314da40ca900143b329a'],
  ['recheck-wl', current, 'b8436a461dc4556a628c8b38b76a47cec6078eb5d98e4a46489cb420218a84c4'],
]) {
  test(row + ' requires its own inputs, all six statuses in order and the full reply digest', () => {
    const expected = row === 'recheck' ? records.map((r, i) => ({ ...r, status: 'differs', ...(i < 2 && { recheckedVerdict: 'open' }), ...(i === 3 && { recheckedVerdict: 'fail' }) })) : records;
    const condition = wlCondition(row, [request], digest, expected);
    assert.ok(acceptsWL(row, { condition, digest }));
    assert.equal(acceptsWL(row, undefined), false);
    assert.equal(acceptsWL(row, { condition, digest: 'bad' }), false);
    assert.equal(wlCondition(row, [request === original ? current : original], digest, expected).holds, false);
    assert.equal(wlCondition(row, [request], 'bad', expected).holds, false);
    assert.equal(wlCondition(row, [request], digest, expected.slice(1)).holds, false);
    // a flight that could not be flown again is not one that differs
    if (row === 'recheck') assert.equal(wlCondition(row, [request], digest, expected.map((r, i) => (i === 1 ? { ...r, status: 'cannotRefly', recheckedVerdict: null } : r))).holds, false);
    for (const patch of [{ status: 'match' }, { recheckedVerdict: 'fail' }, { missing: ['field'] }]) {
      const broken = [{ ...expected[0], ...patch }, ...expected.slice(1)];
      assert.equal(wlCondition(row, [request], digest, broken).holds, false);
    }
  });
}

import { snapshotDigests, acceptsSnapshots } from '../browser/t1/wl-recheck.mjs';

test('W-L comparison requires all three committed snapshot identities', () => {
  const clean = snapshotDigests(file => readFileSync(new URL('../../public/data/' + file, import.meta.url)));
  assert.ok(acceptsSnapshots(clean));
  assert.equal(acceptsSnapshots(undefined), false);
  for (const file of Object.keys(clean)) assert.equal(acceptsSnapshots({ ...clean, [file]: 'unknown' }), false);
});
