import { createHash } from 'node:crypto';

// Measured before OE-2, on 48dcf3dd, committed snapshots and Chromium 153.
// See W-L-rerecord.md, lines 558–569. The canonical reply digest covers
// every record, criterion, numerical field and verdict (as always excluding app).
// The two replies were hashed again for OE-9 step 2 (2026-12-22): the design records' sun-synchronous
// inclination moved, and with it their figures (3B-OE9-callers.md); cc2b9830… and 4d626af5… before.
// And for S20-LV, LV-2 (2026-12-23), on the build of that step: Falcon 9's sourced data move its two flights
// (89d54f56… and b2ad76d1… before; recheck-wl's request, with the results built again, 312702e6…). In the
// October file the second flight, a failed one, now ends at T+542 s and not T+555 s, short of the instant it was
// graded at, so the re-check says that it cannot be flown again to it (`notReached`).
// And for the ascent planned on the whole burn (2026-12-25, PHYSICS.md §5): both Falcon 9 flights move
// (5c1fb74e… and 14521960… before; recheck-wl's request, with the results built again, db9a1b68…), and the
// second lasts past the instant it was graded at again, so that it is flown to it and differs. At those instants of the
// October flights (T+3240 s and T+560 s) neither of today's is over: its goals are pending and its verdict open.
// And for Soyuz-2.1a's programme read in its own frame (2026-12-25, VALIDATION.md §10): the peak load the re-check of the
// abort expects moves by 5e-7 g, and nothing else (a6407617… and 666550b2… before; the requests as they were).
// And for the propellant the FAA prints for Falcon 9 and its own kick of 3.2° (2026-12-30, VALIDATION.md §10): its two flights move (1359ed7b… and
// ec4e395c… before; recheck-wl's request, with the results built again, 2ccf4b16…).
const pins = {
  recheck: {
    input: '16b08d6a2cc4c93bec9b833c7c866003ff762f02aa2996fa8c7af3af6cea2109',
    output: 'faa14d3b846d1869f59e0344977184d75da031cd5eeaf5633945c02978833565',
    states: ['differs', 'differs', 'differs', 'differs', 'differs', 'differs'],
    open: [0, 1],
  },
  'recheck-wl': {
    input: 'cdef616dd8a152511c08621f0e0ef388f61364d89e5d664eb87fe3e166ebeedc',
    output: '9f633417c88dcb19e8e1540fc97359886c60074387741353440f57ab5eebf1f9',
    states: ['borderline', 'match', 'match', 'differs', 'differs', 'differs'],
  },
};

export function wlCondition(row, messages, reply, records) {
  const pin = pins[row];
  const input = createHash('sha256').update(JSON.stringify(messages[0])).digest('hex');
  const statuses = records?.map(r => r.status);
  const holds = messages.length === 1 && input === pin.input && reply === pin.output
    && records?.length === 6 && records.every((r, i) => r.status === pin.states[i]
      && r.recheckedVerdict === (r.status === 'cannotRefly' ? null : pin.open?.includes(i) ? 'open' : r.recordedVerdict) && r.missing.length === 0);
  return { what: 'W-L ' + row + ' exact request and all replies, verdicts as pinned', input, statuses, holds };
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
