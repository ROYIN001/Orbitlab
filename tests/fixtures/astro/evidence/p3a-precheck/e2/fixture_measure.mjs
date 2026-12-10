// The measuring device (rel.mjs on the bundled base) run on the plan's own fixture cases ($P3_OUT/fixture.json, written by
// fixture_cases.py): for each row of the Step 2 table of Task 3 (P3-E2) the measured worst against the row's bound, then
// the wrong variants on the same cases.  The guards and the dt = 0 branches the plan prescribes are added here as wrappers.
import fs from 'node:fs';
import path from 'node:path';
import { relativeState, absoluteState, relativeKepler, cwMatrix, yaMatrix, keplerUniversal, rswBasis, st } from './rel.mjs';
const F = JSON.parse(fs.readFileSync(path.join(path.resolve(process.env.P3_OUT), 'fixture.json')));
const MU_E = 3.986004415e14;
const fin = (...a) => a.every(Number.isFinite);
const flat = (s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];
const NAN = (k) => new Array(k).fill(NaN);
const NANS = () => ({ r: { x: NaN, y: NaN, z: NaN }, v: { x: NaN, y: NaN, z: NaN } });
const IDENT = () => { const m = new Array(36).fill(0); for (let i = 0; i < 6; i++) m[7 * i] = 1; return m; };
// ---- the device with the plan's guards and branches
const gCw = (n, dt) => (!fin(n, dt) || !(n > 0) ? NAN(36) : dt === 0 ? IDENT() : cwMatrix(n, dt));
function gYa(t, dt, mu, variant) {
  if (!fin(...flat(t), dt, mu) || !(mu > 0)) return NAN(36);
  if (dt === 0 && variant !== 'no-branch') {
    const R = Math.hypot(t.r.x, t.r.y, t.r.z), v2 = t.v.x ** 2 + t.v.y ** 2 + t.v.z ** 2;
    const hx = t.r.y * t.v.z - t.r.z * t.v.y, hy = t.r.z * t.v.x - t.r.x * t.v.z, hz = t.r.x * t.v.y - t.r.y * t.v.x;
    return 2 / R - v2 / mu > 0 && Math.hypot(hx, hy, hz) > 0 ? IDENT() : NAN(36);
  }
  return yaMatrix(t, dt, mu, variant);
}
const gRel = (t, c) => (fin(...flat(t), ...flat(c)) ? relativeState(t, c) : NAN(6));
const gAbs = (t, rel) => (fin(...flat(t), ...rel) ? absoluteState(t, rel) : NANS());
const gRelK = (t, rel, dt, mu) => (fin(...flat(t), ...rel, dt, mu) ? relativeKepler(t, rel, dt, mu) : NAN(6));
// ---- wrong variants
const relNoOmega = (t, c) => { const b = rswBasis(t); const d = [c.r.x - t.r.x, c.r.y - t.r.y, c.r.z - t.r.z], w = [c.v.x - t.v.x, c.v.y - t.v.y, c.v.z - t.v.z];
  const dot = (a, u) => a[0] * u.x + a[1] * u.y + a[2] * u.z; return [dot(d, b.r), dot(d, b.s), dot(d, b.w), dot(w, b.r), dot(w, b.s), dot(w, b.w)]; };
const relK_fixedMu = (t, rel, dt) => relativeState(keplerUniversal(t, dt, MU_E), keplerUniversal(absoluteState(t, rel), dt, MU_E));
const relK_inertialRate = (t, rel, dt, mu) => { const good = relativeKepler(t, rel, dt, mu); const bad = relNoOmega(keplerUniversal(t, dt, mu), keplerUniversal(absoluteState(t, rel), dt, mu)); return [good[0], good[1], good[2], bad[3], bad[4], bad[5]]; };
const relK_noOmegaRelState = (t, rel, dt, mu) => relNoOmega(keplerUniversal(t, dt, mu), keplerUniversal(absoluteState(t, rel), dt, mu));
const cwFlip = (n, dt) => { const m = gCw(n, dt); m[22] = -m[22]; m[27] = -m[27]; return m; };
// ---- measures
function S(M, R, n) {
  let w = 0;
  for (const [a, b] of [[0, 0], [0, 3], [3, 0], [3, 3]]) {
    const k = a === 0 && b === 3 ? n : a === 3 && b === 0 ? 1 / n : 1;
    let d = 0, m = 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { d = Math.max(d, Math.abs(M[6 * (a + i) + b + j] - R[6 * (a + i) + b + j])); m = Math.max(m, Math.abs(R[6 * (a + i) + b + j])); }
    const s = (d * k) / Math.max(1, m * k);
    w = Math.max(w, Number.isNaN(s) ? Infinity : s);
  }
  return w;
}
const step = (q) => 2 ** -52 * 2 ** Math.floor(Math.log2(q));
const len = (a, k = 0) => Math.hypot(a[k], a[k + 1], a[k + 2]);
const diff = (a, b, k = 0) => Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1], a[k + 2] - b[k + 2]);
const ZERO20 = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const pi = i === 2 || i === 5, pj = j === 2 || j === 5; if (pi !== pj) ZERO20.push(6 * i + j); }
const e2 = (x) => (x === 0 ? '0' : x.toExponential(2));
const margin = (worst, bound) => (worst === 0 ? 'inf' : (bound / worst).toFixed(1) + 'x');
const lines = []; const flags = [];
function row(name, worst, bound, split, unit = '') {
  const m = bound / worst;
  lines.push(`${name} | ${e2(worst)}${unit} | ${e2(bound)}${unit} | ${margin(worst, bound)}${m < 10 ? '   <-- INSIDE BY LESS THAN TEN TIMES' + (m < 1 ? ' : OUTSIDE THE BOUND' : '') : ''}`);
  if (m < 10) flags.push(`${name}: worst ${e2(worst)}${unit}, bound ${e2(bound)}${unit}, margin ${m.toFixed(2)}x`);
  if (split) for (const [k, v] of Object.entries(split)) lines.push(`      ${k}: ${typeof v === 'string' ? v : e2(v)}`);
}
const bump = (o, k, v) => { o[k] = Math.max(o[k] ?? 0, v); };
const argmax = {};
const note = (rowName, v, label) => { if (!(argmax[rowName]?.v >= v)) argmax[rowName] = { v, label }; };

// ===== row 1
console.log('the fixture is whole:', ['ya', 'yaBackwards', 'cw', 'coordinates', 'kepler'].map((k) => `${k} ${F[k].length}`).join(', '), '| mu of the families:', F.families.map((f) => f.mu).join(', '));
const muOf = Object.fromEntries(F.families.map((f) => [f.name, f.mu]));

// ===== Clohessy-Wiltshire
{
  const by = {}; let w = 0, zeros = true;
  for (const c of F.cw) {
    const M = gCw(c.n, c.dt), s = S(M, c.matrix, c.n);
    w = Math.max(w, s); bump(by, 'n dt ' + c.nDtLabel, s); note('cw', s, `${c.family}, n dt ${c.nDtLabel}`);
    zeros = zeros && ZERO20.every((i) => M[i] === 0);
  }
  row('Clohessy-Wiltshire equals the exact linearization (48), S', w, 1e-13, by);
  lines.push(`   worst case: ${argmax.cw.label}`);
  lines.push(`the printed zeros are zeros, cwMatrix, 48 cases: ${zeros}`);
}
// ===== eccentric matrix
{
  const lo = {}, hi = {}; let wl = 0, wh = 0, zeros = true;
  for (const c of F.ya) {
    const M = gYa(c.target && st([c.target.r.x, c.target.r.y, c.target.r.z, c.target.v.x, c.target.v.y, c.target.v.z]), c.dt, c.mu), s = S(M, c.matrix, c.n);
    zeros = zeros && ZERO20.every((i) => M[i] === 0);
    if (c.e === '0.9') { wh = Math.max(wh, s); bump(hi, c.family, s); note('ya9', s, `${c.family}, anomaly ${c.anomalyDeg}, n dt ${c.nDtLabel}`); }
    else { wl = Math.max(wl, s); bump(lo, `${c.family}, e ${c.e}`, s); note('ya', s, `${c.family}, e ${c.e}, anomaly ${c.anomalyDeg}, n dt ${c.nDtLabel}`); }
  }
  row('the eccentric matrix, e <= 0.728312 (312), S', wl, 1e-11, lo);
  lines.push(`   worst case: ${argmax.ya.label}`);
  row('the eccentric matrix, e = 0.9 (48), S', wh, 5e-10, hi);
  lines.push(`   worst case: ${argmax.ya9.label}`);
  let wb = 0; const bb = {};
  for (const c of F.yaBackwards) { const M = gYa(c.target, c.dt, c.mu), s = S(M, c.matrix, c.n); wb = Math.max(wb, s); bb[`${c.family}, n dt ${c.nDtLabel}`] = s; zeros = zeros && ZERO20.every((i) => M[i] === 0); }
  row('backwards in time (8), S', wb, 1e-11, bb);
  lines.push(`the printed zeros are zeros, yaMatrix, 368 cases: ${zeros}`);
}
// ===== zero span
{
  const out = [];
  for (const f of F.families) {
    const c = F.ya.find((x) => x.family === f.name && x.e === '0.9');
    const I = IDENT();
    const okYa = gYa(c.target, 0, c.mu).every((v, i) => Object.is(v, I[i])), okCw = gCw(c.n, 0).every((v, i) => Object.is(v, I[i]));
    const raw = gYa(c.target, 0, c.mu, 'no-branch');
    out.push(`${f.name}: yaMatrix identity ${okYa}, cwMatrix identity ${okCw}; WITHOUT the branch yaMatrix is off the identity by S = ${e2(S(raw, I, c.n))}, ${raw.filter((v, i) => !Object.is(v, I[i])).length} of 36 entries not toBe`);
  }
  lines.push('a zero span is the identity (one e = 0.9 target per family, with the explicit branches): ');
  for (const o of out) lines.push('      ' + o);
  const raw = cwMatrix(1e-3, 0), I = IDENT();
  lines.push(`   (f) cwMatrix(1e-3, 0) WITHOUT the branch: entries that are -0 (row, column): ${raw.map((v, i) => (Object.is(v, -0) ? `[${Math.floor(i / 6)}][${i % 6}]` : null)).filter(Boolean).join(' ')}; entries not toBe the identity: ${raw.filter((v, i) => !Object.is(v, I[i])).length}`);
  lines.push(`   the same with 1 - c taken as 2 sin^2(n dt / 2): -0 at ${cwMatrix(1e-3, 0, true).map((v, i) => (Object.is(v, -0) ? `[${Math.floor(i / 6)}][${i % 6}]` : null)).filter(Boolean).join(' ')}`);
}
// ===== circular from a state
{
  let w = 0; const by = {};
  for (const c of F.ya) if (c.e === '0') { const s = S(gYa(c.target, c.dt, c.mu), gCw(c.n, c.dt), c.n); w = Math.max(w, s); bump(by, `${c.family}`, s); bump(by, `n dt ${c.nDtLabel}`, s); note('circ', s, `${c.family}, anomaly ${c.anomalyDeg}, n dt ${c.nDtLabel}`); }
  row('a circular target built from a state gives Clohessy-Wiltshire (48), S', w, 1e-12, by);
  lines.push(`   worst case: ${argmax.circ.label}; against a bound of 2e-12 the margin would be ${(2e-12 / w).toFixed(1)}x`);
}
// ===== coordinates
{
  const rp = {}, rr = {}, ap = {}, av = {}, t1p = {}, t1v = {}, t2p = {}, t2v = {}; const W = [0, 0, 0, 0, 0, 0, 0, 0];
  const ALT = [0, 0, 0, 0, 0, 0]; let speedRatio = 0, speedLabel = '';
  for (const c of F.coordinates) {
    const t = c.target, ch = c.chaser, key = `${c.family}`, key2 = `separation ${c.separation} m`;
    const tr = [t.r.x, t.r.y, t.r.z], tv = [t.v.x, t.v.y, t.v.z];
    const sep = Math.hypot(ch.r.x - t.r.x, ch.r.y - t.r.y, ch.r.z - t.r.z), dvn = Math.hypot(ch.v.x - t.v.x, ch.v.y - t.v.y, ch.v.z - t.v.z);
    const h = Math.hypot(tr[1] * tv[2] - tr[2] * tv[1], tr[2] * tv[0] - tr[0] * tv[2], tr[0] * tv[1] - tr[1] * tv[0]);
    const om = h / (tr[0] ** 2 + tr[1] ** 2 + tr[2] ** 2), sr = step(len(tr)), sv = step(len(tv));
    const rel = gRel(t, ch), abs = flat(gAbs(t, c.rel)), ref = flat(c.chaserOfRel), chf = flat(ch);
    const q = [diff(rel, c.rel) / sep, diff(rel, c.rel, 3) / (om * sep + dvn), diff(abs, ref) / sr, diff(abs, ref, 3) / sv];
    const back = flat(gAbs(t, rel)), again = gRel(t, gAbs(t, c.rel));
    q.push(diff(back, chf) / sr, diff(back, chf, 3) / sv, diff(again, c.rel) / sr, diff(again, c.rel, 3) / sv);
    q.forEach((v, i) => { W[i] = Math.max(W[i], v); note('co' + i, v, `${c.family}, e ${c.e}, separation ${c.separation} m (|v_t| ${len(tv).toFixed(0)} m/s, |v_c| ${len(chf, 3).toFixed(0)} m/s, |r_t| ${len(tr).toFixed(0)} m, |r_c| ${len(chf).toFixed(0)} m)`); });
    // the same six step measures with the step taken at the larger of target and chaser
    const sr2 = step(Math.max(len(tr), len(chf))), sv2 = step(Math.max(len(tv), len(chf, 3)));
    [q[2] * sr / sr2, q[3] * sv / sv2, q[4] * sr / sr2, q[5] * sv / sv2, q[6] * sr / sr2, q[7] * sv / sv2].forEach((v, i) => { ALT[i] = Math.max(ALT[i], v); });
    if (len(chf, 3) / len(tv) > speedRatio) { speedRatio = len(chf, 3) / len(tv); speedLabel = `${c.family}, e ${c.e}, separation ${c.separation} m`; }
    for (const [o, i] of [[rp, 0], [rr, 1], [ap, 2], [av, 3], [t1p, 4], [t1v, 5], [t2p, 6], [t2v, 7]]) { bump(o, key, q[i]); bump(o, key2, q[i]); if (c.family.startsWith('Moon') && c.separation === 1e6) bump(o, 'Moon families at 1e6 m', q[i]); }
  }
  row('relativeState, position / separation (120)', W[0], 4e-15, rp);
  row('relativeState, rate / (|omega| separation + |v_c - v_t|) (120)', W[1], 4e-15, rr);
  row('absoluteState, position, steps at |r_t| (120)', W[2], 16, ap);
  row('absoluteState, velocity, steps at |v_t| (120)', W[3], 16, av);
  row('round trip chaser -> rel -> chaser, position, steps (120)', W[4], 16, t1p);
  row('round trip chaser -> rel -> chaser, velocity, steps (120)', W[5], 16, t1v);
  row('round trip rel -> chaser -> rel, position part, steps at |r_t| (120)', W[6], 16, t2p);
  row('round trip rel -> chaser -> rel, rate part, steps at |v_t| (120)', W[7], 16, t2v);
  for (const i of [3, 5, 7]) lines.push(`   worst case of the ${['', '', '', 'absoluteState velocity', '', 'chaser -> rel -> chaser velocity', '', 'rel -> chaser -> rel rate'][i]} row: ${argmax['co' + i].label}`);
  lines.push(`   largest |v_c| / |v_t| among the 120 cases: ${speedRatio.toFixed(2)} (${speedLabel}): the rate of 1e-3 x separation per second is ${(1e-3 * 1e6).toFixed(0)} m/s at 1e6 m`);
  lines.push('   THE SAME SIX MEASURES WITH THE STEP TAKEN AT THE LARGER OF TARGET AND CHASER (|r_t| or |r_c|; |v_t| or |v_c|), bound 16:');
  ['absoluteState position', 'absoluteState velocity', 'chaser -> rel -> chaser position', 'chaser -> rel -> chaser velocity', 'rel -> chaser -> rel position part', 'rel -> chaser -> rel rate part'].forEach((nm, i) => lines.push(`      ${nm}: ${e2(ALT[i])} steps, margin ${margin(ALT[i], 16)}`));
  // and with the Moon's 1e6 m cases left out, the plan's own scale
  const sub = F.coordinates.filter((c) => !(c.family.startsWith('Moon') && c.separation === 1e6));
  const w3 = [0, 0, 0];
  for (const c of sub) { const t = c.target, sv = step(Math.hypot(t.v.x, t.v.y, t.v.z)); const rel = gRel(t, c.chaser);
    w3[0] = Math.max(w3[0], diff(flat(gAbs(t, c.rel)), flat(c.chaserOfRel), 3) / sv); w3[1] = Math.max(w3[1], diff(flat(gAbs(t, rel)), flat(c.chaser), 3) / sv); w3[2] = Math.max(w3[2], diff(gRel(t, gAbs(t, c.rel)), c.rel, 3) / sv); }
  lines.push(`   WITHOUT the Moon's 1e6 m cases (${sub.length} cases), the plan's own scale (steps at |v_t|): absoluteState velocity ${e2(w3[0])}, chaser -> rel -> chaser velocity ${e2(w3[1])}, rel -> chaser -> rel rate ${e2(w3[2])}`);
}
// ===== the exact two-body answer
const tier = (c) => (c.e === '0.728312' ? 'hi' : 'lo');
const POS = { lo: 2e-5, hi: 5e-4 };
const RATE = { lo: 2e-9, hi: 2e-9 };      // proposed here: one absolute bound for the rate (see the measured worst below)
const POS_PROPOSED = 2e-5;                // proposed here for e = 0.728312 as well, on these cases
{
  const p = { lo: {}, hi: {} }, r = { lo: {}, hi: {} }; const wp = { lo: 0, hi: 0 }, wr = { lo: 0, hi: 0 };
  const rsz = { lo: {}, hi: {} };
  for (const c of F.kepler) {
    const out = gRelK(c.target, c.rel, c.dt, c.mu), k = tier(c);
    const dp = diff(out, c.exact), dr = diff(out, c.exact, 3);
    wp[k] = Math.max(wp[k], dp); wr[k] = Math.max(wr[k], dr);
    bump(p[k], `${c.family}, e ${c.e}`, dp); bump(r[k], `${c.family}, e ${c.e}`, dr);
    bump(p[k], `${c.revolutions} rev`, dp); bump(r[k], `${c.revolutions} rev`, dr);
    note('kp' + k, dp, `${c.family}, e ${c.e}, ${c.start}, ${c.revolutions} rev`); note('kr' + k, dr, `${c.family}, e ${c.e}, ${c.start}, ${c.revolutions} rev (|rate| there ${e2(len(c.exact, 3))} m/s)`);
  }
  row('the exact two-body answer, position, e <= 0.1 (96)', wp.lo, POS.lo, p.lo, ' m'); lines.push(`   worst case: ${argmax.kplo.label}`);
  row('the exact two-body answer, position, e = 0.728312 (48)', wp.hi, POS.hi, p.hi, ' m'); lines.push(`   worst case: ${argmax.kphi.label}; against the proposed ${POS_PROPOSED} m the margin would be ${(POS_PROPOSED / wp.hi).toFixed(1)}x`);
  row('the exact two-body answer, RATE (not in the plan; bound proposed here), e <= 0.1 (96)', wr.lo, RATE.lo, r.lo, ' m/s'); lines.push(`   worst case: ${argmax.krlo.label}`);
  row('the exact two-body answer, RATE (not in the plan; bound proposed here), e = 0.728312 (48)', wr.hi, RATE.hi, r.hi, ' m/s'); lines.push(`   worst case: ${argmax.krhi.label}`);
}
// ===== not an ellipse, bad mean motion, non-finite
{
  const allNaN = (a) => a.every(Number.isNaN);
  const mk = (v, mu) => [st([8e6, 0, 0, ...v]), 100, mu];
  const cases = [[[0, 1e4, 0], 4e14], [[0, 1.1e4, 0], 4e14], [[1e3, 0, 0], 4e14], [[0, 7e3, 0], 0], [[0, 7e3, 0], -4e14]];
  lines.push(`not an ellipse: energy term 2/R - v^2/mu of the first state = ${2 / 8e6 - 1e8 / 4e14} (exactly 0: ${2 / 8e6 - 1e8 / 4e14 === 0}); yaMatrix NaN in all 36 for the five states: ${cases.map(([v, mu]) => allNaN(gYa(...mk(v, mu)))).join(', ')}; cwMatrix(0, 10) and cwMatrix(-1e-3, 10) all NaN: ${allNaN(gCw(0, 10))}, ${allNaN(gCw(-1e-3, 10))}`);
  lines.push(`   WITHOUT the guards (rel.mjs as it is): yaMatrix all NaN for the five states: ${cases.map(([v, mu]) => allNaN(yaMatrix(...mk(v, mu)))).join(', ')}`);
  // non-finite sweep
  const c = F.kepler[0], t0 = flat(c.target), ch0 = flat(F.coordinates[0].chaser);
  let n = 0, bad = 0, badRaw = 0;
  const chk = (g, raw) => { n++; if (!allNaN(g)) bad++; if (!allNaN(raw)) badRaw++; };
  for (const x of [NaN, Infinity, -Infinity]) {
    for (let i = 0; i < 6; i++) {
      const t = st(t0.map((v, j) => (j === i ? x : v))), chs = st(ch0.map((v, j) => (j === i ? x : v))), rel = c.rel.map((v, j) => (j === i ? x : v));
      chk(gRel(t, st(ch0)), relativeState(t, st(ch0))); chk(gRel(st(t0), chs), relativeState(st(t0), chs));
      chk(flat(gAbs(t, c.rel)), flat(absoluteState(t, c.rel))); chk(flat(gAbs(st(t0), rel)), flat(absoluteState(st(t0), rel)));
      chk(gYa(t, c.dt, c.mu), yaMatrix(t, c.dt, c.mu));
      chk(gRelK(t, c.rel, c.dt, c.mu), relativeKepler(t, c.rel, c.dt, c.mu)); chk(gRelK(st(t0), rel, c.dt, c.mu), relativeKepler(st(t0), rel, c.dt, c.mu));
    }
    chk(gYa(st(t0), x, c.mu), yaMatrix(st(t0), x, c.mu)); chk(gYa(st(t0), c.dt, x), yaMatrix(st(t0), c.dt, x));
    chk(gRelK(st(t0), c.rel, x, c.mu), relativeKepler(st(t0), c.rel, x, c.mu)); chk(gRelK(st(t0), c.rel, c.dt, x), relativeKepler(st(t0), c.rel, c.dt, x));
    chk(gCw(x, 10), cwMatrix(x, 10)); chk(gCw(1e-3, x), cwMatrix(1e-3, x));
  }
  lines.push(`a non-finite input gives NaN in every number: ${n} substitutions (NaN, +inf, -inf in each argument position of the five functions); with the explicit guards ${n - bad} pass; WITHOUT them (the formulas alone) ${n - badRaw} pass, ${badRaw} leave a finite or infinite number somewhere`);
}
console.log('\nROW OF THE STEP 2 TABLE | measured worst | bound | margin      (JavaScript on the base; split lines show the worst per group)');
for (const l of lines) console.log(l);

// ===== wrong variants: counts failing per row
console.log('\nWRONG VARIANTS on the same cases: cases failing the row / cases of the row  [smallest and largest value of the failing measure over the row]');
const count = (label, items, f, bound) => {
  let fail = 0, lo = Infinity, hi = 0;
  for (const c of items) { const v = f(c), b = typeof bound === 'function' ? bound(c) : bound; if (!(v <= b)) fail++; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  console.log(`   ${label}: ${fail} / ${items.length}   [${e2(lo)} .. ${e2(hi)}]`);
};
const kepPos = (fn) => (c) => diff(fn(c.target, c.rel, c.dt, c.mu), c.exact);
const kepRate = (fn) => (c) => diff(fn(c.target, c.rel, c.dt, c.mu), c.exact, 3);
const moon = F.kepler.filter((c) => c.family.startsWith('Moon')), earth = F.kepler.filter((c) => !c.family.startsWith('Moon'));
console.log('(a) a fixed Earth mu inside relativeKepler only');
count('the exact two-body answer, position (plan bounds), Moon cases', moon, kepPos(relK_fixedMu), (c) => POS[tier(c)]);
count('the same against the proposed single 2e-5 m', moon, kepPos(relK_fixedMu), POS_PROPOSED);
count('the exact two-body answer, rate (proposed bounds), Moon cases', moon, kepRate(relK_fixedMu), (c) => RATE[tier(c)]);
count('the exact two-body answer, position, Earth cases (same mu: cannot fail)', earth, kepPos(relK_fixedMu), (c) => POS[tier(c)]);
console.log('(b) the rate part of relativeKepler formed as the inertial difference');
count('the exact two-body answer, position (plan bounds: the only assertion of the plan)', F.kepler, kepPos(relK_inertialRate), (c) => POS[tier(c)]);
count('the exact two-body answer, rate (proposed bounds)', F.kepler, kepRate(relK_inertialRate), (c) => RATE[tier(c)]);
console.log('(c) the two 2s entries of cwMatrix flipped');
count('Clohessy-Wiltshire equals the exact linearization', F.cw, (c) => S(cwFlip(c.n, c.dt), c.matrix, c.n), 1e-13);
{ const pass = F.cw.filter((c) => S(cwFlip(c.n, c.dt), c.matrix, c.n) <= 1e-13).map((c) => `n dt ${c.nDtLabel}`); console.log(`      passing: ${[...new Set(pass)].join(', ')} (each of the 4 families)`); }
count('a circular target built from a state gives Clohessy-Wiltshire (cwMatrix is the reference there)', F.ya.filter((c) => c.e === '0'), (c) => S(gYa(c.target, c.dt, c.mu), cwFlip(c.n, c.dt), c.n), 1e-12);
console.log('(d) J = n dt (mean motion) in place of k dt in the eccentric matrix');
count('the eccentric matrix, e <= 0.728312', F.ya.filter((c) => c.e !== '0.9'), (c) => S(gYa(c.target, c.dt, c.mu, 'mean-J'), c.matrix, c.n), 1e-11);
for (const e of ['0', '1e-8', '0.01', '0.1', '0.3', '0.728312']) count(`      of which e ${e}`, F.ya.filter((c) => c.e === e), (c) => S(gYa(c.target, c.dt, c.mu, 'mean-J'), c.matrix, c.n), 1e-11);
count('the eccentric matrix, e = 0.9', F.ya.filter((c) => c.e === '0.9'), (c) => S(gYa(c.target, c.dt, c.mu, 'mean-J'), c.matrix, c.n), 5e-10);
count('backwards in time', F.yaBackwards, (c) => S(gYa(c.target, c.dt, c.mu, 'mean-J'), c.matrix, c.n), 1e-11);
count('a circular target built from a state gives Clohessy-Wiltshire', F.ya.filter((c) => c.e === '0'), (c) => S(gYa(c.target, c.dt, c.mu, 'mean-J'), gCw(c.n, c.dt), c.n), 1e-12);
console.log('(e) omega x rho left out of relativeState');
const cq = (c) => { const t = c.target, ch = c.chaser; const tr = [t.r.x, t.r.y, t.r.z], tv = [t.v.x, t.v.y, t.v.z];
  const sep = Math.hypot(ch.r.x - t.r.x, ch.r.y - t.r.y, ch.r.z - t.r.z), dvn = Math.hypot(ch.v.x - t.v.x, ch.v.y - t.v.y, ch.v.z - t.v.z);
  const h = Math.hypot(tr[1] * tv[2] - tr[2] * tv[1], tr[2] * tv[0] - tr[0] * tv[2], tr[0] * tv[1] - tr[1] * tv[0]);
  return { sep, dvn, om: h / (tr[0] ** 2 + tr[1] ** 2 + tr[2] ** 2), sr: step(len(tr)), sv: step(len(tv)) }; };
count('relativeState, position', F.coordinates, (c) => diff(relNoOmega(c.target, c.chaser), c.rel) / cq(c).sep, 4e-15);
count('relativeState, rate', F.coordinates, (c) => { const q = cq(c); return diff(relNoOmega(c.target, c.chaser), c.rel, 3) / (q.om * q.sep + q.dvn); }, 4e-15);
count('absoluteState (not touched: cannot fail), velocity steps', F.coordinates, (c) => diff(flat(absoluteState(c.target, c.rel)), flat(c.chaserOfRel), 3) / cq(c).sv, 16);
count('round trip chaser -> rel -> chaser, velocity steps', F.coordinates, (c) => diff(flat(absoluteState(c.target, relNoOmega(c.target, c.chaser))), flat(c.chaser), 3) / cq(c).sv, 16);
count('round trip rel -> chaser -> rel, rate part steps', F.coordinates, (c) => diff(relNoOmega(c.target, absoluteState(c.target, c.rel)), c.rel, 3) / cq(c).sv, 16);
count('the exact two-body answer, position (plan bounds)', F.kepler, kepPos(relK_noOmegaRelState), (c) => POS[tier(c)]);
count('the exact two-body answer, rate (proposed bounds)', F.kepler, kepRate(relK_noOmegaRelState), (c) => RATE[tier(c)]);
console.log('(f) cwMatrix without an explicit branch for dt = 0');
count('a zero span is the identity (cwMatrix, toBe), one per family', F.families, () => (cwMatrix(1e-3, 0).every((v, i) => Object.is(v, IDENT()[i])) ? 0 : 1), 0.5);

console.log('\nCORRECT RESULTS INSIDE A BOUND BY LESS THAN TEN TIMES, OR OUTSIDE:');
console.log(flags.length ? flags.map((f) => '   ' + f).join('\n') : '   none');
