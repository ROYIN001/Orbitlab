import { createHash } from 'node:crypto';

// Measured before OE-2, on 48dcf3dd, committed snapshots and Chromium 153.
// See W-L-rerecord.md, lines 558–569. The canonical reply digest covers
// every record, criterion, numerical field and verdict (as always excluding app).
// The two replies were hashed again for OE-9 step 2 (2026-12-22): the design records' sun-synchronous
// inclination moved, and with it their figures (3B-OE9-callers.md); cc2b9830… and 4d626af5… before.
const pins = {
  recheck: {
    input: '16b08d6a2cc4c93bec9b833c7c866003ff762f02aa2996fa8c7af3af6cea2109',
    output: '89d54f56dd1132268a1ce3a9d25f0501d43faa01000e0ceebec4b21939a33dda',
    states: ['differs', 'differs', 'differs', 'differs', 'differs', 'differs'],
  },
  'recheck-wl': {
    input: '312702e60a716d156e7dc525840979a82f094c7d2aecff2b3a4529ac8ad4a8f6',
    output: 'b2ad76d17854baf17e498e7ef26f7058d77d8b028d4f2d5c25fbccdcc6698b51',
    states: ['borderline', 'match', 'match', 'differs', 'differs', 'differs'],
  },
};

export function wlCondition(row, messages, reply, records) {
  const pin = pins[row];
  const input = createHash('sha256').update(JSON.stringify(messages[0])).digest('hex');
  const statuses = records?.map(r => r.status);
  const holds = messages.length === 1 && input === pin.input && reply === pin.output
    && records?.length === 6 && records.every((r, i) => r.status === pin.states[i]
      && r.recordedVerdict === r.recheckedVerdict && r.missing.length === 0);
  return { what: 'W-L ' + row + ' exact request and all replies, unchanged verdicts', input, statuses, holds };
}

export function acceptsWL(row, report) {
  const pin = pins[row];
  return report?.digest === pin.output && report.condition?.input === pin.input
    && report.condition.holds === true && JSON.stringify(report.condition.statuses) === JSON.stringify(pin.states);
}

// A committed-data comparison only. Pages refreshes get their own tests.
const snapshots = {
  'earth-orientation.json': 'ee5b1a284767988ba04366909a7916aa53532849ba946f47857aed8112c06d3c',
  'satellites.json': '5ca3154426c6585ab6117e02fe59e9ca0c2fe2abbc99c6da095dccabffd0d319',
  'space-weather.json': '42619054678f795bf8197137ca738c9fa45a22cf28c3a2da2289a64dd2b0e3d8',
};

export function snapshotDigests(read) {
  return Object.fromEntries(Object.keys(snapshots).map(file =>
    [file, createHash('sha256').update(read(file)).digest('hex')]));
}

export function acceptsSnapshots(actual) {
  return Object.entries(snapshots).every(([file, sha]) => actual?.[file] === sha);
}
