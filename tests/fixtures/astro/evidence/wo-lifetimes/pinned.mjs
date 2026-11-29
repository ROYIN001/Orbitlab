// node pinned.mjs : the pinned tests' own cases (tests/reentry, ballistic, activity, d06), run with the app's
// code in Node from the bundles, today and with every change together (f_cowell: the mean method reads none
// of e or J3/J4, so this is f for the mean runs). Nothing is run in the repository; writes parts/pinned.json.
import { writeFileSync } from 'node:fs';
const today = await import('./bundle-today.mjs');
const vb = await import('./bundle-variant.mjs');
const C_LIGHT = 299792458;
const F = { gm: 3.986004415e14, re: 6378136.3, j2: 1.0826261738e-3, j3: -2.5324105e-6, j4: -1.6198976e-6, earthFixed: 'teme', geodesy: 'base', omega: 7.292115146706979e-5, muMoon: 4.902800066e12, pSun: 1361 / C_LIGHT, sunMoon: 'base' };
const jdOf = (iso) => Date.parse(iso) / 86400000 + 2440587.5;
const DEG = Math.PI / 180;

function suite(app) {
  const measured = app.measuredActivity(app.DATA.SOLAR, null).series;
  const r = {};
  const edge = (p, actual) => p.window ? Math.min(actual - p.window[0], p.window[1] - actual) : null; // days, < 0 outside
  // tests/reentry.test.ts: the four Long March 5B cores inside their windows
  r.cz5b = app.CZ5B_STAGES.map((s) => {
    const p = app.predictReentry(app.elementsFromRecord(s.elements), { mass: s.mass, area: app.tumblingCylinderArea(s.length, s.diameter), cd: 2.2 }, measured);
    return { name: s.name, days: p.jd - p.from, edgeDays: edge(p, jdOf(s.reentry)) };
  });
  // tests/ballistic.test.ts: the size arm (66) and the fitted arm
  const list = app.DATA.STAGES.stages.map((s) => ({ s, el: app.elementsFromRecord(s.elements), actual: jdOf(s.reentry) }));
  const size = list.filter((x) => x.s.mass && x.s.length && x.s.diameter).map((x) => {
    const p = app.predictReentry(x.el, { mass: x.s.mass, area: app.tumblingCylinderArea(x.s.length, x.s.diameter), cd: 2.2 }, measured, 400);
    return { name: x.s.name, ecc: x.s.elements.ECCENTRICITY >= app.ECCENTRIC, jd: p.jd, from: p.from, edgeDays: edge(p, x.actual),
      err: p.jd === null ? null : (p.jd - p.from) / (x.actual - p.from) - 1 };
  });
  r.size = { n: size.length, inside: size.filter((x) => x.edgeDays !== null && x.edgeDays >= 0).length,
    transfer: size.filter((x) => x.ecc).length, transferInside: size.filter((x) => x.ecc && x.edgeDays !== null && x.edgeDays >= 0).length,
    transferWithin25: size.filter((x) => x.ecc && x.err !== null && Math.abs(x.err) < 0.25).length,
    transferUp: size.filter((x) => x.ecc && x.jd === null).map((x) => x.name), rows: size };
  const fit = list.map((x) => ({ ...x, b: app.ballisticFromDecayRate(x.el, measured) })).filter((x) => x.b !== null).map((x) => {
    const p = app.predictReentry(x.el, app.craftOfB(x.b), measured, 400);
    return { name: x.s.name, b: x.b, jd: p.jd, edgeDays: edge(p, x.actual) };
  });
  r.fit = { n: fit.length, predicted: fit.filter((x) => x.jd !== null).length, inside: fit.filter((x) => x.edgeDays !== null && x.edgeDays >= 0).length, rows: fit };
  // Starshine 2 within the day (ballistic.test.ts)
  const s = app.DATA.SPHERES.spheres[1];
  const sets = [app.elementsFromRecord(s.last), app.elementsFromRecord(s.elements)];
  const a = app.predictFromRequest({ sets, from: 'history', craft: { mass: s.mass, area: Math.PI * (s.diameter / 2) ** 2, cd: 2.2 }, activity: measured, horizonDays: 30 }, () => true);
  r.starshine2 = { b: a.b, offDays: a.reentry.jd - jdOf('2002-04-26T12:00:00Z') };
  // NAPA-2, size and fitted
  const el = app.elementsFromRecord(app.NAPA2.elements);
  const actual = jdOf(`${app.NAPA2.decay}T12:00:00Z`) - (el.jdEpoch + el.jdEpochFrac);
  const p1 = app.predictReentry(el, { mass: app.NAPA2.mass, area: app.tumblingBoxArea(app.NAPA2.size), cd: 2.2 }, measured, 3000);
  const b = app.ballisticFromDecayRate(el, measured);
  const p2 = app.predictReentry(el, app.craftOfB(b), measured, 3000);
  r.napa2 = { sizeErr: (p1.jd - p1.from) / actual - 1, fittedErr: (p2.jd - p2.from) / actual - 1 };
  // activity.test.ts: the seven spheres, measured, within 25 %
  r.spheres = app.DATA.SPHERES.spheres.map((sp) => {
    const st = app.meanStart(app.elementsFromRecord(sp.elements));
    const act = jdOf(`${sp.decay}T12:00:00Z`) - st.jd;
    const L = app.propagate(st.r, st.v, st.jd, { method: 'mean', duration: 3 * 365 * 86400, forces: { ...app.ALL_FORCES, activity: measured }, spacecraft: { mass: sp.mass, area: Math.PI * (sp.diameter / 2) ** 2, cd: 2.2, cr: 1.3 } }).lifetime;
    return { name: sp.name, err: L / 86400 / act - 1 };
  });
  // d06-disposal.test.ts V-V2b: lowered orbits down within 25 years
  r.vv2b = [[600, 0], [800, 70], [1000, 130], [1400, 250], [1800, 335]].map(([hKm, read]) => {
    const rr = app.R_EARTH + hKm * 1e3, vA = Math.sqrt(app.MU_EARTH / rr) - (read + 10), i = 55 * DEG;
    const L = app.propagate([rr, 0, 0], [0, vA * Math.cos(i), vA * Math.sin(i)], 2461041.5, { method: 'mean', duration: 25 * app.YEAR, forces: { ...app.ALL_FORCES, activity: app.ECSS_LEVELS.moderate }, spacecraft: { mass: 100, area: 1, cd: 2.2, cr: 1.3 } }).lifetime;
    return { hKm, lifetimeYears: L === null ? null : L / app.YEAR };
  });
  return r;
}
const t0 = performance.now();
const out = { part: 'pinned', made: new Date().toISOString(), node: process.version, pinned: {} };
vb.setCfg({});
out.pinned.today = suite(today);
console.log('today done', ((performance.now() - t0) / 1000).toFixed(0), 's');
vb.setCfg(F);
out.pinned.all = suite(vb);
vb.setCfg({});
console.log('all done', ((performance.now() - t0) / 1000).toFixed(0), 's');
for (const k of ['today', 'all']) {
  const p = out.pinned[k];
  console.log(k, 'cz5b', p.cz5b.map((x) => x.edgeDays.toFixed(3)).join(' '), '| size', p.size.n, p.size.inside, p.size.transfer, p.size.transferInside, p.size.transferWithin25, p.size.transferUp,
    '| fit', p.fit.n, p.fit.predicted, p.fit.inside, '| starshine', p.starshine2.offDays.toFixed(4), '| napa2', p.napa2.sizeErr.toFixed(5), p.napa2.fittedErr.toFixed(5),
    '| vv2b', p.vv2b.map((x) => x.lifetimeYears?.toFixed(3)).join(' '), '| spheres max', Math.max(...p.spheres.map((x) => Math.abs(x.err))).toFixed(4));
  const minEdge = (rows) => Math.min(...rows.filter((x) => x.edgeDays !== null).map((x) => Math.abs(x.edgeDays)));
  console.log(k, 'min |edge| days size', minEdge(p.size.rows).toFixed(4), 'fit', minEdge(p.fit.rows).toFixed(4));
}
writeFileSync('parts/pinned.json', JSON.stringify(out, null, 1));
