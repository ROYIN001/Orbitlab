// Writes p1-ideal.json beside itself: for each orbit of P1's grid (tests/astro-propagate-short-period.test.ts), what an
// ideal first-order theory leaves in P1's three parts, made with the app's Cowell core alone, before any module exists
// (the orchestrating session's ruling of 2026-12-02 on P1; docs/development/reports/PA-P-propagator.md, §3b).
//
// How it is run, from the repository's root (node_modules present):
//   node tests/fixtures/astro/propagate/make_p1_ideal.mjs
// It bundles core.ts, front.ts and density.ts of src/astro/propagate with the repository's rolldown, as make_nature.mjs does. About five minutes.
// Nothing is random.
//
// For each orbit (the grid's mean elements, in the test's order):
//   1. a start whose elements, averaged numerically over one revolution of the core under J2 alone (96 instants, a
//      second pass with the first pass's mean period), have the grid's a, e cos ω, e sin ω and i: fixed point, six passes;
//   2. the true secular rates, from 20 revolutions of the core under J2 alone from that start (96 instants a
//      revolution; the difference of the first and last revolutions' averages): of the node Ω and of the argument of
//      latitude u = ω + M (osculating); for i under 1° or over 179°, where the node is not defined well, of the
//      longitude u + Ω (u − Ω for a retrograde orbit) and no node;
//   3. the "ideal theory": one revolution of the core from the start at the 24 instants k T / 24 (T from the
//      first-order mean-anomaly rate, as in the test), each position turned about the orbit's normal by
//      (first-order rate − true rate of u) · t and about the Earth's axis by (first-order − true node rate) · t. This is
//      what a module with an exact short-period map, carried by the plan's first-order rates, would give;
//   4. P1's decomposition of that ideal theory against the core's own positions, as the test does it (radial,
//      cross-track, along-track less c·t fitted through zero): the largest |part| over the instants, metres, and the
//      largest |part| / max(1, (p / r_k)³) over the instants (the local scale of the term; ruling of 2026-12-02).
// Also the reference's spread share, as the test computes it (`referenceSpread`), so that the counts can be printed.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../../../..');
const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
// The bundle reads core.ts, front.ts and density.ts of src/astro/propagate and what they import, never index.ts or
// short-period.ts (the module under test); those two may hold uncommitted work and are not read.
const NOT_READ = ['src/astro/propagate/index.ts', 'src/astro/propagate/short-period.ts'];
const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src', ...NOT_READ.map((f) => `:(exclude)${f}`)], { cwd: ROOT, encoding: 'utf8' }).trim();
if (dirty) throw new Error(`src has uncommitted changes; the fixture must come from a commit:\n${dirty}`);

const scratch = mkdtempSync(join(tmpdir(), 'make-p1-ideal-'));
const entry = join(scratch, 'entry.ts');
const at = (p) => JSON.stringify(resolve(ROOT, p));
writeFileSync(entry, [
  `export { propagateCowell, gcrfToTemeState, temeToGcrfState } from ${at('src/astro/propagate/core.ts')};`,
  `export { elementsOf, stateAt } from ${at('src/astro/propagate/front.ts')};`,
  `export { zeroEop } from ${at('src/astro/propagate/density.ts')};`,
  `export { EGM2008_20 } from ${at('src/astro/base/egm2008-20.ts')};`,
].join('\n'));
const { rolldown } = await import(pathToFileURL(resolve(ROOT, 'node_modules/rolldown/dist/index.mjs')).href);
const bundle = await rolldown({ input: entry, platform: 'node', logLevel: 'warn' });
const out = join(scratch, 'bundle.mjs');
await bundle.write({ file: out, format: 'esm', codeSplitting: false });
await bundle.close();
const app = await import(pathToFileURL(out).href);
rmSync(scratch, { recursive: true, force: true });

const GM = app.EGM2008_20.gm, RF = app.EGM2008_20.radius, J2 = -app.EGM2008_20.c[3] * Math.sqrt(5);
const DEG = Math.PI / 180, TWO_PI = 2 * Math.PI, R_HEIGHT = 6378137;
const EPOCH = { a: 2460389.5, b: 0.5 };
const NO_BODY = { mass: 1, srpArea: 0, cr: 0, dragArea: 0, cd: 0 };
const J2_ONLY = { field: { degree: 2, order: 0 }, sun: false, moon: false, radiation: false, drag: null };
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const frac = (x) => x - Math.floor(x);
const cross3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
const dot3 = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const unit = (p) => { const n = Math.hypot(...p); return [p[0] / n, p[1] / n, p[2] / n]; };
const rot = (p, w, a) => { const c = Math.cos(a), s = Math.sin(a), wx = cross3(w, p), wd = dot3(w, p); return [0, 1, 2].map((j) => p[j] * c + wx[j] * s + w[j] * wd * (1 - c)); };
function eccentricAnomaly(M, e) { let E = e < 0.8 ? M : Math.PI; for (let k = 0; k < 60; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-16) break; } return E; }
const keplerState = (el) => app.stateAt(el, eccentricAnomaly(el.M, el.e));
function cowellStates(r0, v0, epoch, times) {
  const start = app.temeToGcrfState({ r: { x: r0[0], y: r0[1], z: r0[2] }, v: { x: v0[0], y: v0[1], z: v0[2] } }, epoch, app.zeroEop);
  const res = [];
  app.propagateCowell(start.r, start.v, epoch, {
    forces: J2_ONLY, body: NO_BODY, eop: app.zeroEop, times, recordShadow: false,
    onState: (k, s) => { const t = app.gcrfToTemeState(s, { a: epoch.a, b: epoch.b + times[k] / 86400 }, app.zeroEop); res.push({ r: [t.r.x, t.r.y, t.r.z], v: [t.v.x, t.v.y, t.v.z] }); return undefined; },
  });
  return res;
}
function rates(el) {
  const n = Math.sqrt(GM / el.a ** 3), p = el.a * (1 - el.e * el.e), eta = Math.sqrt(1 - el.e * el.e), c = Math.cos(el.i), k = J2 * (RF / p) ** 2;
  return { node: -1.5 * n * k * c, perigee: 0.75 * n * k * (5 * c * c - 1), anomaly: n * (1 + 0.75 * k * eta * (3 * c * c - 1)) };
}

// the test's grid, in its order
const GRID = [];
{
  let k = 0;
  for (const aKm of [6600, 7000, 7500, 8000, 26560]) for (const e of [0, 0.001, 0.02, 0.1, 0.3, 0.7]) for (const iDeg of [0.01, 28.5, 63.4, 90, 98, 179]) for (const wDeg of [0, 90, 200]) {
    const a = aKm * 1e3;
    if (a * (1 - e) - R_HEIGHT <= 150e3) continue;
    k++;
    GRID.push({ a, e, i: iDeg * DEG, raan: TWO_PI * frac(k * 0.6180339887498949), argp: wDeg * DEG, M: TWO_PI * frac(k * 0.7548776662466927) });
  }
}

// the test's averaging (eccentricity as the length of the TEME vector) for the spread, and the pre-check's
// (e cos ω, e sin ω about the node) for the start
function averagedNode(r0, v0, epoch) {
  const o = app.elementsOf(r0, v0);
  let a = o.a, res = o;
  for (let pass = 0; pass < 2; pass++) {
    const T = TWO_PI * Math.sqrt(a ** 3 / GM), N = 96;
    const st = cowellStates(r0, v0, epoch, Array.from({ length: N + 1 }, (_, k) => (k * T) / N)).slice(0, N);
    let sa = 0, sx = 0, sy = 0, si = 0;
    for (const s of st) { const e = app.elementsOf(s.r, s.v); sa += e.a; sx += e.e * Math.cos(e.argp); sy += e.e * Math.sin(e.argp); si += e.i; }
    res = { a: sa / N, e: Math.hypot(sx / N, sy / N), i: si / N, raan: o.raan, argp: Math.atan2(sy / N, sx / N), M: 0 };
    a = res.a;
  }
  return res;
}
function averagedTeme(r0, v0, epoch) {
  let a = app.elementsOf(r0, v0).a, res = { a, e: 0, i: 0 };
  for (let pass = 0; pass < 2; pass++) {
    const T = TWO_PI * Math.sqrt(a ** 3 / GM), N = 96;
    const st = cowellStates(r0, v0, epoch, Array.from({ length: N + 1 }, (_, k) => (k * T) / N)).slice(0, N);
    let sa = 0, si = 0; const se = [0, 0, 0];
    for (const { r, v } of st) {
      const el = app.elementsOf(r, v); sa += el.a; si += el.i;
      const rn = Math.hypot(...r), v2 = dot3(v, v), rv = dot3(r, v);
      for (let j = 0; j < 3; j++) se[j] += ((v2 - GM / rn) * r[j] - rv * v[j]) / GM;
    }
    res = { a: sa / N, e: Math.hypot(...se) / N, i: si / N };
    a = res.a;
  }
  return res;
}
const termSize = (el) => (J2 * RF * RF) / (el.a * (1 - el.e * el.e));
function referenceShare(el) {
  const s0 = keplerState(el);
  const T = TWO_PI * Math.sqrt(el.a ** 3 / GM);
  const times = Array.from({ length: 9 }, (_, k) => (k * T) / 8);
  const starts = cowellStates(s0.r, s0.v, EPOCH, times).slice(0, 8);
  const means = starts.map((s, k) => averagedTeme(s.r, s.v, { a: EPOCH.a, b: EPOCH.b + times[k] / 86400 }));
  const sp = (f) => Math.max(...means.map(f)) - Math.min(...means.map(f));
  const term = termSize(el);
  return Math.max(sp((m) => m.a) / term, (el.a * sp((m) => m.e)) / term, (el.a * sp((m) => m.i)) / term);
}
function numericStart(m) {
  let x = { ...m };
  const u0 = m.argp + m.M;
  for (let k = 0; k < 6; k++) {
    const s = keplerState(x);
    const nm = averagedNode(s.r, s.v, EPOCH);
    const ex = x.e * Math.cos(x.argp) + (m.e * Math.cos(m.argp) - nm.e * Math.cos(nm.argp));
    const ey = x.e * Math.sin(x.argp) + (m.e * Math.sin(m.argp) - nm.e * Math.sin(nm.argp));
    const argp = Math.atan2(ey, ex);
    x = { ...x, a: x.a + (m.a - nm.a), i: x.i + (m.i - nm.i), e: Math.hypot(ex, ey), argp, M: u0 - argp };
  }
  return keplerState(x);
}
/** The local scale of the term at a distance r (the ruling of 2026-12-02 on P1 and P11): max(1, (p / r)³). */
const localScale = (pSemi, r) => Math.max(1, (pSemi / r) ** 3);
function decompose(ref, theory, times, pSemi) {
  const parts = ref.map((s, k) => {
    const rh = unit(s.r), hh = unit(cross3(s.r, s.v)), th = cross3(hh, rh);
    const d = [theory[k][0] - s.r[0], theory[k][1] - s.r[1], theory[k][2] - s.r[2]];
    return { radial: dot3(d, rh), cross: dot3(d, hh), along: dot3(d, th), t: times[k], scale: localScale(pSemi, Math.hypot(...s.r)) };
  });
  let st = 0, tt = 0; for (const p of parts) { st += p.along * p.t; tt += p.t * p.t; }
  const c = st / tt;
  let radial = 0, cr = 0, along = 0;
  const local = { radial: 0, cross: 0, along: 0 };
  for (const p of parts) {
    const ra = Math.abs(p.radial), cx = Math.abs(p.cross), al = Math.abs(p.along - c * p.t);
    radial = Math.max(radial, ra); cr = Math.max(cr, cx); along = Math.max(along, al);
    local.radial = Math.max(local.radial, ra / p.scale); local.cross = Math.max(local.cross, cx / p.scale); local.along = Math.max(local.along, al / p.scale);
  }
  return { radial, cross: cr, along, drift: c * times[times.length - 1], local };
}

const orbits = [];
const t0 = performance.now();
for (const [n, el] of GRID.entries()) {
  const s0 = numericStart(el);
  const r1 = rates(el), T = TWO_PI / r1.anomaly;
  const equatorial = el.i < 1 * DEG || el.i > 179 * DEG, retro = el.i > Math.PI / 2;
  // the true secular rates over 20 revolutions
  const per = 96, nRev = 20, N = per * nRev;
  const long = Array.from({ length: N + 1 }, (_, k) => (k * T) / per);
  const st = cowellStates(s0.r, s0.v, EPOCH, long);
  const U = [], NODE = [];
  let pu = 0, ou = 0, pn = 0, on = 0;
  st.forEach((s, k) => {
    const o = app.elementsOf(s.r, s.v);
    const u0 = equatorial ? o.argp + o.M + (retro ? -o.raan : o.raan) : o.argp + o.M;
    let x = u0 + ou; if (k > 0) { x = pu + wrap(x - pu); ou = x - u0; } pu = x; U.push(x);
    let y = o.raan + on; if (k > 0) { y = pn + wrap(y - pn); on = y - o.raan; } pn = y; NODE.push(y);
  });
  const avg = (A, j0) => { let s = 0; for (let k = j0; k < j0 + per; k++) s += A[k]; return s / per; };
  const uTrue = (avg(U, N - per) - avg(U, 0)) / long[N - per];
  const nTrue = (avg(NODE, N - per) - avg(NODE, 0)) / long[N - per];
  const u1 = r1.anomaly + r1.perigee + (equatorial ? (retro ? -r1.node : r1.node) : 0);
  const dU = u1 - uTrue, dN = equatorial ? 0 : r1.node - nTrue;
  // the ideal theory at the 24 instants
  const times = Array.from({ length: 25 }, (_, k) => (k * T) / 24);
  const one = cowellStates(s0.r, s0.v, EPOCH, times);
  const ideal = one.map((s, k) => {
    const turned = rot(s.r, unit(cross3(s.r, s.v)), dU * times[k]);
    return dN === 0 ? turned : rot(turned, [0, 0, 1], dN * times[k]);
  });
  const f = decompose(one.slice(1), ideal.slice(1), times.slice(1), el.a * (1 - el.e * el.e));
  const share = referenceShare(el);
  const bound = Math.max(0.02, 5 * share) * termSize(el);
  orbits.push({ elements: el, term: termSize(el), bound, ideal: f });
  if (n % 20 === 0) console.log(`${n + 1} of ${GRID.length}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}
let judged = 0;
const out3 = [];
for (const o of orbits) for (const part of ['radial', 'cross', 'along']) {
  if (o.ideal.local[part] <= 0.5 * o.bound) judged++;
  else out3.push(`${(o.elements.a / 1e3).toFixed(0)} km e ${o.elements.e} i ${(o.elements.i / DEG).toFixed(2)} w ${(o.elements.argp / DEG).toFixed(0)}: ${part} ${(100 * o.ideal.local[part] / o.bound).toFixed(1)} % of the local bound`);
}
const radialWorst = Math.max(...orbits.map((o) => o.ideal.local.radial / o.bound));
console.log(`judged ${judged} of ${3 * orbits.length}; radial worst ${(100 * radialWorst).toFixed(3)} % of the bound; not judged:\n${out3.join('\n')}`);

const file = {
  about: 'P1\'s ideal remainders (tests/astro-propagate-short-period.test.ts; the orchestrating session\'s ruling of 2026-12-02): for each orbit of P1\'s grid, in the test\'s order, the largest radial, cross-track and along-track-less-the-fitted-drift parts, metres, that an ideal first-order theory leaves against the Cowell core under J2 alone over one revolution at 24 instants (the core\'s own positions turned about the orbit normal and the Earth\'s axis by the measured errors of the first-order secular rates), with `drift` the along-track drift the fit removes, m, and `local` the largest over the instants of each part divided by the local scale max(1, (p / r_k)³) there (r_k the core\'s distance from the centre, p of the grid\'s mean elements; the ruling of 2026-12-02 on the local scale); made by make_p1_ideal.mjs beside this file with the core alone at commit `base`, before the module. `term` is J2·R²/p, m, and `bound` the per-orbit bound the test computes (max(2 %, 5 × the reference\'s spread) of the term), m, both for information: the test computes its own bound. A part is judged on an orbit only where `local` is at most half the bound (instant by instant: at no instant does the ideal remainder pass half the local bound there); the radial part on every orbit.',
  base, orbits,
};
writeFileSync(resolve(here, 'p1-ideal.json'), JSON.stringify(file, null, 1) + '\n');
console.log(`wrote p1-ideal.json, base ${base}`);

