import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wlCondition, acceptsWL } from '../browser/t1/wl-recheck.mjs';

const read = file => JSON.parse(readFileSync(new URL('../fixtures/' + file, import.meta.url)));
const original = read('t1/requests.json').workers.recheck.messages[0];
const current = { ...original, results: [read('recheck/results.orbitlab-results.json')] };
const records = read('recheck/expected.json').records;

for (const [row, request, digest] of [
  ['recheck', original, 'faa14d3b846d1869f59e0344977184d75da031cd5eeaf5633945c02978833565'],
  ['recheck-wl', current, '9f633417c88dcb19e8e1540fc97359886c60074387741353440f57ab5eebf1f9'],
]) {
  test(row + ' requires its own inputs, all six statuses in order and the full reply digest', () => {
    const expected = row === 'recheck' ? records.map((r, i) => ({ ...r, status: 'differs', ...(i < 2 && { recheckedVerdict: 'open' }) })) : records;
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
