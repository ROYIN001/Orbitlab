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
// And for S20 Phase 5's solar array (2026-12-30, docs/development/reports/S20-P5-satellite.md §3): the array is sized for
// the day of the year that asks the most of it, so the power margins of the two satellite designs fall (1359ed7b… and
// ec4e395c… before; recheck-wl's request, with those two results built again, 2ccf4b16…), and nothing else moves. The
// October file's first design was handed in at 10.0 % against a floor of 10 %, re-checked at 10.4 % before this and at
// 6.9 % after it: it differs, and its verdict turns to fail.
// And for the propellant the FAA prints for Falcon 9 and its own kick of 3.2° (2026-12-30, VALIDATION.md §10): its two flights move (1359ed7b… and
// ec4e395c… before; recheck-wl's request, with the results built again, 2ccf4b16…).
// The last two came on two branches, and each had its own pair of digests: 8c066a0e… and b8436a46… for the array alone, faa14d3b… and
// 9f633417… for Falcon 9 alone (recheck-wl's requests 3af9b0b5… and cdef616d…). These are of the tree that holds both (2027-01-01),
// measured on its own build: the two flights move as the one says, the two power margins as the other, and nothing else.
const pins = {
  recheck: {
    input: '16b08d6a2cc4c93bec9b833c7c866003ff762f02aa2996fa8c7af3af6cea2109',
    output: 'b32d4adf3b5d661a71954f73ca6c69bf8703520efe1947412f24fbb4ff29b680',
    states: ['differs', 'differs', 'differs', 'differs', 'differs', 'differs'],
    verdicts: { 0: 'open', 1: 'open', 3: 'fail' }, // where today's is not the recorded one
  },
  'recheck-wl': {
    input: 'ad0fb03326bcd4c0b5b6b51470c73e38e501fa871de126acc079cc1738f51036',
    output: '881dfca6a9b89fd44134ceb6f1289267cb15d331557c0bb5343228552111d9a7',
    states: ['borderline', 'match', 'match', 'borderline', 'match', 'differs'],
  },
};

export function wlCondition(row, messages, reply, records) {
  const pin = pins[row];
  const input = createHash('sha256').update(JSON.stringify(messages[0])).digest('hex');
  const statuses = records?.map(r => r.status);
  const holds = messages.length === 1 && input === pin.input && reply === pin.output
    && records?.length === 6 && records.every((r, i) => r.status === pin.states[i]
      && r.recheckedVerdict === (r.status === 'cannotRefly' ? null : pin.verdicts?.[i] ?? r.recordedVerdict) && r.missing.length === 0);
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
