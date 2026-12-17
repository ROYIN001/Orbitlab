import { readFileSync } from 'node:fs';
import { carryUncertainty } from './job.mjs';
import { parseTle } from './engines.mjs';
const H = JSON.parse(readFileSync('/home/claude/wt-oe7-reader/tests/fixtures/astro/tools/history/orekit-history.json'));
const l = H.histories.find((h) => h.name === 'sun-synchronous').lines.at(-1); const el = parseTle(l[0], l[1]).elements;
const t0 = Date.now();
const out = carryUncertainty({ kind: 'uncertainty', el, jd: el.jdEpoch + el.jdEpochFrac, table: null, hours: 168, degree: 20, sun: true, moon: true, drag: true, radiation: true, ratio: 0.02, first: { sigmas: [107, 308, 169], growth: 1500 } }, () => {});
const last = out.rows.at(-1);
console.log('168 h, every force:', Date.now() - t0, 'ms; rows', out.rows.length, 'last linear', last.linear.map((x) => x.toFixed(1)), 'vs sqrt(308^2+10500^2)', Math.hypot(308, 10500).toFixed(1), 'curved', last.curved.map((x) => x.toFixed(1)), 'inward', last.inward.toFixed(2), 'size', last.size.toExponential(2));
