// Collects rows/*.json and checks.json into results.json and writes tables.txt.
//   node tables.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { BOUNDS } from './lib.mjs';

const ROWS = [['sun-synchronous', 'E'], ['gps', 'E'], ['geostationary', 'E'], ['molniya', 'E'], ['station', 'E'], ['transfer', 'E'], ['station', 'G'], ['transfer', 'G']];
const NOT_USABLE = new Set(['station E', 'transfer E']);
// PF-16-trajectories.md, "The integration allowance of the E, F and G rows": the allowance for the two integrations
// (m, m/s); the propagator's own step error is to stay inside it ("Assumed of the propagator").
const ALLOW = { 'station E': [0.4282, 4.8475e-4], 'sun-synchronous E': [1e-3, 1e-6], 'gps E': [1e-3, 1e-6], 'geostationary E': [1e-3, 1e-6],
  'transfer E': [0.1595, 1.9516e-5], 'molniya E': [1e-3, 1e-6], 'station G': [1e-3, 1e-6], 'transfer G': [1e-3, 1e-6] };
const integ = (d, r) => { const [aR, aV] = ALLOW[`${d.orbit} ${d.level}`]; return Math.max(r.vsConverged.drEnd / aR, r.vsConverged.dvEnd / aV); };
const data = ROWS.map(([o, l]) => JSON.parse(readFileSync(`rows/${o}-${l}.json`, 'utf8')));
const checks = existsSync('checks.json') ? JSON.parse(readFileSync('checks.json', 'utf8')) : null;
const g = (x, d = 2) => (x == null ? '-' : x === 0 ? '0' : Math.abs(x) >= 0.01 && Math.abs(x) < 1000 ? x.toPrecision(d + 1) : x.toExponential(d));
const pad = (s, n) => String(s).padEnd(n);
const lines = [];
const table = (head, rows) => {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  lines.push(head.map((h, i) => pad(h, w[i])).join(' | '));
  lines.push(w.map((n) => '-'.repeat(n)).join('-|-'));
  rows.forEach((r) => lines.push(r.map((c, i) => pad(c, w[i])).join(' | ')));
  lines.push('');
};
const find = (d, f) => d.rows.find((r) => Object.entries(f).every(([k, v]) => r[k] === v));
const name = (d) => `${d.orbit} ${d.level}`;
const usable = (d) => (NOT_USABLE.has(name(d)) ? 'not usable as it stands (not judged)' : 'usable');
const met = (x) => (x <= 1 ? 'met' : 'MISSED');

lines.push('PRE-CHECK OF PF-16 ROWS E AND G WITH DOP853 ON THE BASE (made 2026-11-29)');
lines.push('');
lines.push('Factor: the largest of |dr| end / position bound, |dv| end / velocity bound, the largest hourly |dr| / position');
lines.push('bound and the largest hourly |dv| / velocity bound. 1 or less is inside. "Factor without hourly v" leaves out the');
lines.push('last ratio, as the W-O integrator report did for rows A to D. Level E uses the ellipsoid shadow unless the column');
lines.push('says otherwise. "Located": the shadow edges are located and the integration lands on each.');
lines.push('');

lines.push('TABLE 1. Each row at the setting that met rows A to D (DOP853, tolerance 1e-13, environment interpolated), without');
lines.push('and with location of the shadow edges.');
lines.push('');
table(['Row', 'Status', 'Edges', '|dr| end (m)', '|dv| end (m/s)', 'Hourly |dr| max', 'Hourly |dv| max', 'Bound (m, m/s)', 'Factor', 'Which ratio', 'Factor without hourly v', 'Verdict (all four)', 'Verdict (without hourly v)', 'Integrator error / allowance'],
  data.flatMap((d) => (d.level === 'E' ? ['plain', 'located'] : ['plain']).map((ev) => {
    const r = find(d, { tol: 1e-13, env: 'interp', edges: ev, shadow: d.level === 'E' ? 'ellipsoid' : 'none' });
    const which = ['fR', 'fV', 'fHr', 'fHv'].reduce((a, k) => (r[k] > r[a] ? k : a), 'fR');
    return [name(d), usable(d), ev, g(r.drEnd), g(r.dvEnd), g(r.maxHourlyDr), g(r.maxHourlyDv), `${g(r.boundR)}, ${g(r.boundV)}`, g(r.factor),
      { fR: 'end r', fV: 'end v', fHr: 'hourly r', fHv: 'hourly v' }[which], g(r.factorWO), met(r.factor), met(r.factorWO), g(integ(d, r))];
  })));

lines.push('TABLE 2. Every setting. Integrator error: the run against a converged run of the same right-hand side and the same');
lines.push('environment (DOP853 at 1e-15 with the edges located), end |dr| and largest hourly |dv|. Steps: accepted; rejected by');
lines.push('the error test (of which the attempted step contained a shadow edge of the converged run); steps cut to land on an');
lines.push('edge; smallest step (after the first five steps and leaving out steps cut to an edge or the span end); smallest');
lines.push('accepted step that contains an edge. Accelerations and environments counted; time of one run (ms, one machine).');
lines.push('Integ. / allow.: the integrator error at the end (position and velocity) over the row\'s allowance for the two integrations.');
lines.push('');
for (const d of data) {
  lines.push(`${name(d)} (${usable(d)}); bound ${g(d.bound[0])} m, ${g(d.bound[1])} m/s; allowance for the two integrations ${g(ALLOW[name(d)][0])} m, ${g(ALLOW[name(d)][1])} m/s; the reference's noise ${g(d.noise.position)} m, ${g(d.noise.velocity)} m/s`);
  table(['Shadow', 'Tol', 'Env', 'Edges', 'Factor', 'w/o hourly v', '|dr| end', '|dv| end', 'Hr |dr|', 'Hr |dv|', 'Integ. |dr| end', 'Integ. hr |dv|', 'Integ. / allow.', 'Steps', 'Rejected (over an edge)', 'Cut to edge', 'Smallest step (s)', 'Smallest over an edge (s)', 'Median step (s)', 'Acc', 'Env', 'Shadow fn', 'ms'],
    d.rows.map((r) => [r.shadow, r.tol, r.env, r.edges, g(r.factor), g(r.factorWO), g(r.drEnd), g(r.dvEnd), g(r.maxHourlyDr), g(r.maxHourlyDv),
      g(r.vsConverged.drEnd), g(r.vsConverged.maxHourlyDv), g(integ(d, r)), r.steps.accepted, `${r.steps.rejected} (${r.steps.rejectedOverAnEdge})`, r.steps.cutToEdge,
      g(r.steps.smallestStep), g(r.steps.smallestStepOverAnEdge), g(r.steps.medianStep), r.cost.acc, r.cost.env, r.cost.g, r.ms.toFixed(0)]));
  lines.push(`Converged runs, 1e-14 against 1e-15 (both located): ${Object.entries(d.convChecks).map(([k, v]) => `${k} ${g(v.drEnd)} m end, ${g(v.maxHourlyDr)} m hourly, ${g(v.maxHourlyDv)} m/s hourly`).join('; ')}`);
  lines.push('');
}

if (checks) {
  lines.push('TABLE 3. The shadow: an edge-located run (1e-14, interpolated environment) against the times the generator printed for');
  lines.push("Orekit's own EclipseDetector run (rounded to 0.1 s there). Ellipsoid: the limb on the ellipsoid, the tangency point on the");
  lines.push("Sun's side (the model used). Far: the other tangency point (a diagnostic). Sphere: the equatorial radius.");
  lines.push('');
  table(['Orbit', 'Shadow', 'Penumbra crossings', 'Time in penumbra (s)', 'Time in umbra (s)', 'Penumbra - Orekit (s)', 'Umbra - Orekit (s)'],
    Object.entries(checks.shadowTimes).flatMap(([o, v]) => [['Orekit, printed', v.orekitPrinted], ['ellipsoid', v.ellipsoid], ['far', v['ellipsoid-far']], ['sphere', v.sphere]]
      .map(([k, s]) => [o, k, s.n, s.pen.toFixed(3), s.umb.toFixed(3), k.startsWith('Orekit') ? '' : (s.pen - v.orekitPrinted.pen).toFixed(3), k.startsWith('Orekit') ? '' : (s.umb - v.orekitPrinted.umb).toFixed(3)])));
  lines.push('Sun-synchronous, gps and molniya: no edge on any run (the shadow functions stay positive), as the reference found.');
  lines.push('');
}

lines.push('TABLE 4. The parts at level E, on converged runs (DOP853 1e-15, edges located, environment interpolated unless named).');
lines.push('Each cell: |dr| end (m); largest hourly |dr| (m); largest hourly |dv| (m/s). "Radiation part": (run E - run D at the same');
lines.push('setting) - (reference E - reference D), the error of what the radiation term adds. "Orekit Sun, Moon": the environment at');
lines.push("every stage with Orekit's hourly Sun and Moon (the gate's second run); \"+ frame\": also Orekit's Earth-fixed frame.");
lines.push('');
const P = [
  ['convergedEllipsoidVsReference', 'Converged E (ellipsoid) - reference E'],
  ['convergedSphereVsReference', 'Converged E (sphere) - reference E'],
  ['convergedRatio1VsReference', 'Converged E (ratio forced to 1) - reference E'],
  ['sphereVsEllipsoid', 'Sphere - ellipsoid (converged)'],
  ['ratio1VsEllipsoid', 'Ratio 1 - ellipsoid (converged): the shadow'],
  ['referenceEminusD', 'Reference E - reference D: the radiation term'],
  ['convergedDVsReferenceD', 'Converged D - reference D: the rest'],
  ['radiationPartEllipsoid', 'Radiation part, ellipsoid'],
  ['radiationPartSphere', 'Radiation part, sphere'],
  ['radiationPartRatio1', 'Radiation part, ratio 1'],
  ['interpVsFullConverged', 'Interpolated - every stage (converged)'],
  ['convergedOrekitSunMoonVsReference', 'Converged E, Orekit Sun, Moon - reference E'],
  ['convergedOrekitSunMoonFrameVsReference', 'Converged E, Orekit Sun, Moon + frame - reference E'],
  ['convergedDOrekitSunMoonVsReferenceD', 'Converged D, Orekit Sun, Moon - reference D'],
  ['convergedDOrekitSunMoonFrameVsReferenceD', 'Converged D, Orekit Sun, Moon + frame - reference D'],
];
const dE = data.filter((d) => d.level === 'E');
const cell = (v) => `${g(v.drEnd)}; ${g(v.maxHourlyDr)}; ${g(v.maxHourlyDv)}`;
table(['Part', ...dE.map(name)], P.map(([k, label]) => [label, ...dE.map((d) => cell(d.parts[k]))]));
table(['Bound (m; m/s)', ...dE.map(name)], [['', ...dE.map((d) => `${g(d.bound[0])}; ${g(d.bound[1])}`)]]);

lines.push('TABLE 5. The parts at level G (converged runs, as table 4).');
lines.push('');
const dG = data.filter((d) => d.level === 'G');
const PG = [['convergedVsReference', 'Converged G - reference G'], ['convergedDVsReferenceD', 'Converged D - reference D'], ['referenceGminusD', 'Reference G - reference D: the drag term'],
  ['interpVsFullConverged', 'Interpolated - every stage (converged)'], ['convergedOrekitSunMoonVsReference', 'Converged G, Orekit Sun, Moon - reference G'], ['convergedOrekitSunMoonFrameVsReference', 'Converged G, Orekit Sun, Moon + frame - reference G']];
table(['Part', ...dG.map(name)], PG.map(([k, label]) => [label, ...dG.map((d) => cell(d.parts[k]))]));

lines.push('TABLE 6. Level D for context: the converged D run against reference D, with the hourly velocity that the W-O report');
lines.push("did not count, against rows D's bounds; and the hour and radius of the largest hourly |dv|.");
lines.push('');
table(['Orbit', '|dr| end', 'Hourly |dr|', 'Hourly |dv|', 'Bound D (m, m/s)', 'Factor without hourly v', 'Hourly |dv| / bound', 'Hour', 'Radius there (km)'],
  dE.map((d) => { const v = d.parts.convergedDVsReferenceD; const [bR, bV] = BOUNDS[d.orbit].D;
    return [d.orbit, g(v.drEnd), g(v.maxHourlyDr), g(v.maxHourlyDv), `${g(bR)}, ${g(bV)}`, g(Math.max(v.drEnd / bR, v.dvEnd / bV, v.maxHourlyDr / bR)), g(v.maxHourlyDv / bV), v.hourOfMaxDv, (v.radiusAtMaxDv / 1e3).toFixed(0)]; }));

if (checks) {
  lines.push('CHECKS (checks.json): kRef from P_ref D_ref^2 against the ties: relative ' + g(checks.kRef.rel) + '; the pressure on a sunlit state 1e8 m');
  lines.push(`towards the Sun gives kRef ${checks.pressure.kFromAcc.toExponential(15)} against the ties' ${checks.pressure.tiesKRefFromAcceleration.toExponential(15)};`);
  lines.push(`limb of a sphere against asin(R / r): ${g(checks.limb.sphereWorstRad)} rad worst; ellipsoid limb inside the polar and equatorial`);
  lines.push(`spheres' limbs and on the surface at 2,000 points: ${checks.limb.ellipsoidOutsideBracketsOrOffSurface} outside; the lighting ratio non-decreasing`);
  lines.push(`with the separation and continuous at both edges: ${checks.masking.nonDecreasingWithSeparation}; the instrumented DOP853 without edge location takes`);
  lines.push(`the same steps and gives the same states as lib.mjs's runDop853: ${checks.sameSteps.map((s) => `${s.orbit} D ${s.env}, ${s.stepsA} = ${s.stepsB} steps, end difference ${s.endDiff} m`).join('; ')}.`);
  lines.push('');
}
lines.push('NOTES');
lines.push('');
[
  'What was run. The force model of level D in lib.mjs (copied from the gate script, unchanged) with, at level E, radiation',
  'pressure added: P_ref (D_ref / d)^2 Cr A / m along the Sun-to-spacecraft direction, d = |r - r_sun|, times the lighting',
  "ratio, with the reference's P_ref = 4.56e-6 N/m^2 and D_ref = 149,597,870,000 m and the spacecraft of the fixture (10 m^2,",
  "Cr 1.5, 1,000 kg); the Sun's position from the base's sunState through the environment, as for level D. Level G is lib.mjs's",
  'own level G (drag of an exponential atmosphere turning with the Earth), unchanged.',
  '',
  'Settings. DOP853 at 1e-13 with the environment interpolated is the setting the brief names (the cheapest that met rows A to',
  'D); the environment at every stage and 1e-14 are also named by the brief. 1e-12 and 1e-15 were added as neighbours before',
  'any result was seen. The converged run of each right-hand side is DOP853 at 1e-15 with the edges located; its distance to',
  'the run at 1e-14 is printed under each row of table 2. Chosen after the first results were seen: the "smallest step"',
  'leaves out the first five steps (the start step of 60 s otherwise set it on most rows) and steps cut to land on an edge or',
  'on the end of the span; results.json also counts rejections within 600 s of an edge, a window chosen without trial.',
  'The edge is located by bisection on the dense output to 1e-7 s, chosen before any run.',
  '',
  'The shadow model. Established from the ties (constants.radiation.shadowModel, quoting the library at the tag 13.1.9) and',
  'the generator: a conical shadow with umbra and penumbra; the Earth the only occulting body; the separation between the',
  "directions to the Sun and to the Earth's centre, the angular radius of the Earth's limb on the ellipsoid in the plane",
  "through the spacecraft, the Sun and the centre, and the Sun's apparent radius asin(695,700 km / |r - r_sun|); ratio 0",
  'when separation - limb + sun <= 1e-10 rad, 1 when separation - limb - sun >= -1e-10 rad, and between them 1 minus the',
  "overlap of the two discs over the Sun's disc. Assumed, not in the ties: the overlap is the flat circle-circle formula in",
  'angles (the form recalled from the library, written in maskingRatio); of the two points where lines from the spacecraft',
  "touch the ellipsoid's section, the one nearer the Sun; the Sun's position geometric (no light time, no aberration).",
  'Evidence for the ellipsoid and the Sun-side point: table 3.',
  "The shadow times of the model agree with the times the generator printed for the library's own eclipse run within",
  '0.08 s over the span on all three eclipsed orbits; the far tangency point is 67 s off on station and the sphere 160 s.',
  '',
  'Not established. Whether the reference itself located the shadow edges. If the library adds eclipse detectors of its own',
  'for a radiation force (as recalled, not checked here: no network and no library source in the repository), the reference',
  "was integrated with the edges located, which would fit what was measured: the located runs agree with the reference's",
  'station E within 5.6 mm, while the plain runs are 0.013 to 1.9 m from it (largest hourly distance).',
  'PF-16-trajectories.md names "event detection of the shadow edges in the reference" as a remedy; if the library already',
  'does it, that remedy is not available as written.',
  'The source of the 0.0117 m left in the radiation part on station E (table 4) is not separated: the integrator here is',
  "converged to 5e-5 m and the shadow times agree, so it may be the reference's own error at the edges; it is 1.4 times the",
  "budget's radiation term for that row (1.63e-3 x 5.13 m = 8.4e-3 m) and 2.7 % of the row's allowance.",
  '',
  'In the existing scripts (reported, not fixed). lib.mjs says its coefficients are checked by verify_dop853.mjs; the file',
  "is verify.mjs. lib.mjs's compare() and the W-O factor count the hourly position but not the hourly velocity; with the",
  "hourly velocity, molniya D is at 1.38 and transfer D at 0.90 of row D's velocity bound (table 6), from the base's Sun and",
  "Moon near perigee. lib.mjs's acceleration() treats every level other than A to D as G (drag), so level E cannot be",
  'passed to it; makeModelX adds radiation to level D instead.',
].forEach((l) => lines.push(l));
lines.push('');
writeFileSync('tables.txt', lines.join('\n') + '\n');
writeFileSync('results.json', JSON.stringify({ made: '2026-11-29', rows: data, checks }, null, 1));
console.log(lines.length, 'lines');
