// OE-9 lifetime half, step A, row H1 (docs/development/plan/S20-3B-OE9.md, section 11): the size an orbit loses to
// drag between two element sets for B = 1, by a quadrature of the reference author's own, on 20 pairs of sets of
// the development half (development.json.gz beside this file: gzip of the file as drawn, whose sha256 is checked).
//
//   node make_h1_fixture.mjs <out.json>     (P3_OUT set, outside the repository; `npm ci` done)
//
// What is the app's: the density (`airDensity`, NRLMSISE-00 at a TEME position, with `tableEop`), the Sun as
// measured (`measuredActivity` of src/data/solar-daily.json, read by `indicesAt` at each instant), the TLE reader and
// SGP4's un-Kozai'd mean motion (`satrecFrom`), MU_EARTH for a = (GM/n²)^(1/3) as the text has it, and the field's
// GM, radius and J2 (EGM2008_20). Everything else is coded here: the orbit between the sets as section 11 gives it
// (a, e, i on the line between them; the node and the perigee at the mean of the two sets' first-order J2 rates, what
// is left at the second set shared out in proportion to time), but carried in time, not averaged: every 30 s of the
// span the satellite is put where it is on that orbit (its mean anomaly running at the mean motion), at its own
// instant of UT with that day's indices, its radius moved by J2's first-order short-period term (Brouwer 1959,
// section 9, coded below from the formula), and the rate of a, da/dt = 2a²/GM v·a_drag, with the drag along the
// velocity relative to air that turns with the Earth, is summed over the span. M = −∫ da/dt dt, in m for B = 1 m²/kg.
//
// The pairs are chosen by rule, before any comparison: twenty targets of perigee height, eccentricity and gap. A
// pair is two sets of one lead of one object, 2 to 90 days apart, both with e under 0.09, the later lower; handed to
// the engine alone they are neighbours. For each target, the first pair (objects by catalogue number, leads 5y, 3y,
// 1y, 180d, sets in order) in the target's bins of perigee height and eccentricity whose gap is within a quarter of
// the target's (a day at least), of an object not used yet; failing that the nearest gap.
//
// Recorded besides, per pair: M at 60 s (the step's convergence), and at 120 s with SGP4's short-period radius
// (Spacetrack Report No. 3, Lane's form) and with none, to show what the radius term is worth.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../../..');
const out = path.resolve(process.env.P3_OUT);
if (out === repo || out.startsWith(repo + path.sep)) throw new Error('P3_OUT must be outside the repository');
const bundle = path.join(out, 'h1-app.mjs');
{
  const from = (p) => JSON.stringify(path.join(repo, p));
  fs.writeFileSync(path.join(out, 'h1-entry.ts'), `
export { airDensity } from ${from('src/astro/propagate/density')};
export { radiusShortPeriod } from ${from('src/astro/propagate/short-period')};
export { indicesAt } from ${from('src/astro/base/activity')};
export { EGM2008_20 } from ${from('src/astro/base/egm2008-20')};
export { EARTH_ROTATION_RATE } from ${from('src/astro/base/frames')};
export { jd2 } from ${from('src/astro/base/time')};
export { measuredActivity } from ${from('src/orbit/solar-series')};
export { default as HISTORY } from ${from('src/data/solar-daily.json')};
export { parseTle } from ${from('src/orbit/tle')};
export { satrecFrom } from ${from('src/orbit/sgp4')};
export { tableEop } from ${from('src/orbit/eop-table')};
export { MU_EARTH } from ${from('src/physics/constants')};
`);
  execFileSync(path.join(repo, 'node_modules/.bin/rolldown'), [path.join(out, 'h1-entry.ts'), '--format', 'esm', '--file', bundle], { cwd: repo, stdio: 'ignore' });
}
const A = await import(bundle);
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo }).toString().trim();
const DEV_SHA256 = 'a7716f412302c01472ae17ddf26d9ac5b889944a4b5f7f2f5edc81c8db83c35a';
const devBytes = zlib.gunzipSync(fs.readFileSync(path.join(here, 'development.json.gz')));
if (createHash('sha256').update(devBytes).digest('hex') !== DEV_SHA256) throw new Error('development.json.gz is not the half as drawn');
const dev = JSON.parse(devBytes);

const GM = A.EGM2008_20.gm, RF = A.EGM2008_20.radius, J2 = -A.EGM2008_20.c[3] * Math.sqrt(5), W = A.EARTH_ROTATION_RATE;
const R_HEIGHT = 6378137;
const measured = A.measuredActivity(A.HISTORY, null).series;

/** a set as section 11 reads it */
function pointOf(s) {
  const el = A.parseTle(s.line1, s.line2).elements;
  if (!el) throw new Error(`unreadable ${s.line1}`);
  const n = A.satrecFrom(el).no_unkozai / 60;
  return { t: el.jdEpoch + el.jdEpochFrac, a: Math.cbrt(A.MU_EARTH / (n * n)), e: el.ecco, i: el.inclo, raan: el.nodeo, argp: el.argpo, M: el.mo };
}

/** J2's first-order secular rates of the node and the perigee, rad/s */
function j2Rates(a, e, i) {
  const n = Math.sqrt(GM / a ** 3), p = a * (1 - e * e), k = 1.5 * J2 * (RF / p) ** 2 * n;
  return { node: -k * Math.cos(i), perigee: 0.75 * J2 * (RF / p) ** 2 * n * (5 * Math.cos(i) ** 2 - 1) };
}
const wrap = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));

/** Brouwer's first-order short-period term of the radius at eccentric anomaly E, m (section 9 of Brouwer 1959) */
function brouwerDr(a, e, i, argp, E) {
  const eta2 = 1 - e * e, eta = Math.sqrt(eta2), rOverA = 1 - e * Math.cos(E);
  const cf = (Math.cos(E) - e) / rOverA, sf = (eta * Math.sin(E)) / rOverA, f = Math.atan2(sf, cf);
  const ar = 1 / rOverA, u = argp + f, th2 = Math.cos(i) ** 2, s2 = 1 - th2;
  const g2 = (J2 * RF * RF) / (2 * a * a), g2p = g2 / (eta2 * eta2);
  // δa, δe·e and e δl, Brouwer's short-period parts
  const dA = a * g2 * ((3 * th2 - 1) * (ar ** 3 - eta ** -3) + 3 * s2 * ar ** 3 * Math.cos(2 * u));
  // e δe = (η²/2) {γ2 [(3θ²−1)((a/r)³ − η⁻³) + 3(1−θ²)((a/r)³ − η⁻⁴) cos 2u] − γ2' (1−θ²) e [3 cos(2u−f) + cos(2u+f)]};
  // δe·cos f is wanted, so the e is divided out by series where e is small
  const C = e * cf;
  // (a/r)³ − η⁻³ = (D³ − η³)/η⁶ and (a/r)³ − η⁻⁴ = (D³ − η²)/η⁶, each e times what is below
  const k3 = cf * (3 + 3 * C + C * C);
  const t1 = (k3 + (e * (1 + eta + eta2)) / (1 + eta)) / eta2 ** 3;
  const t2 = (k3 + e) / eta2 ** 3;
  const dE = (eta2 / 2) * (g2 * ((3 * th2 - 1) * t1 + 3 * s2 * t2 * Math.cos(2 * u)) - g2p * s2 * (3 * Math.cos(2 * u - f) + Math.cos(2 * u + f)));
  const q = ar * ar * eta2;
  const eDl = -(eta ** 3 / 4) * g2p * (2 * (3 * th2 - 1) * (q + ar + 1) * sf
    + 3 * s2 * ((1 - q - ar) * Math.sin(2 * u - f) + (q + ar + 1 / 3) * Math.sin(2 * u + f)));
  // r = a (1 − e cos E): δr = (r/a) δa − a cos f δe + (a sin f / η) e δl
  return rOverA * dA - a * cf * dE + ((a * sf) / eta) * eDl;
}

/** SGP4's short-period radius (Lane's form, Spacetrack Report No. 3), m */
function laneDr(a, e, i, argp, E) {
  const p = a * (1 - e * e), r = a * (1 - e * Math.cos(E)), beta = Math.sqrt(1 - e * e);
  const nu = Math.atan2(beta * Math.sin(E), Math.cos(E) - e), c2 = Math.cos(i) ** 2;
  return -0.75 * J2 * (RF / p) ** 2 * beta * (3 * c2 - 1) * r + 0.25 * J2 * (RF * RF / p) * (1 - c2) * Math.cos(2 * (argp + nu));
}

function kepler(M, e) {
  let E = e < 0.8 ? M : Math.PI;
  for (let k = 0; k < 30; k++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-14) break;
  }
  return E;
}

/** M between p and q for B = 1, stepping `dt` seconds; `radius` the short-period term or null */
function quadrature(p, q, dt, radius) {
  const span = (q.t - p.t) * 86400;
  const steps = Math.ceil(span / dt), h = span / steps;
  const rp = j2Rates(p.a, p.e, p.i), rq = j2Rates(q.a, q.e, q.i);
  const node = (rp.node + rq.node) / 2, perigee = (rp.perigee + rq.perigee) / 2;
  const restNode = wrap(q.raan - p.raan - node * span), restArgp = wrap(q.argp - p.argp - perigee * span);
  let sum = 0, M = p.M;
  for (let k = 0; k < steps; k++) {
    const s = (k + 0.5) * h, w = s / span;
    const a = p.a + w * (q.a - p.a), e = p.e + w * (q.e - p.e), i = p.i + w * (q.i - p.i);
    const raan = p.raan + node * s + w * restNode, argp = p.argp + perigee * s + w * restArgp;
    const n = Math.sqrt(GM / a ** 3);
    // the mean anomaly at the middle of this step
    const Mk = M + n * h / 2;
    M += n * h;
    const E = kepler(((Mk % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), e);
    const eta = Math.sqrt(1 - e * e), cE = Math.cos(E), sE = Math.sin(E), den = 1 - e * cE;
    const x = a * (cE - e), y = a * eta * sE, vx = (-a * n * sE) / den, vy = (a * n * eta * cE) / den;
    const cO = Math.cos(raan), sO = Math.sin(raan), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(argp), sw = Math.sin(argp);
    const P = [cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si];
    const Q = [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si];
    const r = [x * P[0] + y * Q[0], x * P[1] + y * Q[1], x * P[2] + y * Q[2]];
    const v = [vx * P[0] + vy * Q[0], vx * P[1] + vy * Q[1], vx * P[2] + vy * Q[2]];
    const rn = a * den, stretch = radius ? 1 + radius(a, e, i, argp, E) / rn : 1;
    const rs = [r[0] * stretch, r[1] * stretch, r[2] * stretch];
    const jd = p.t + s / 86400;
    const rho = A.airDensity(rs, A.jd2(jd), A.indicesAt(measured, jd), A.tableEop);
    const vr = [v[0] + W * rs[1], v[1] - W * rs[0], v[2]];
    const vm = Math.hypot(vr[0], vr[1], vr[2]);
    const ad = [-0.5 * rho * vm * vr[0], -0.5 * rho * vm * vr[1], -0.5 * rho * vm * vr[2]];
    sum += ((2 * a * a) / GM) * (v[0] * ad[0] + v[1] * ad[1] + v[2] * ad[2]) * h;
  }
  return -sum;
}

// the self-check of the transcription of Brouwer's term against the app's (they must agree to rounding)
{
  let worst = 0;
  for (const [a, e, i, argp] of [[6778e3, 0, 1.7, 0.3], [6878e3, 0.05, 0.9, 2.1], [7200e3, 0.09, 1.2, 4], [6700e3, 0.001, 0.2, 5]]) {
    for (let k = 0; k < 24; k++) {
      const E = (k * 2 * Math.PI) / 24 + 0.01;
      worst = Math.max(worst, Math.abs(brouwerDr(a, e, i, argp, E) - A.radiusShortPeriod({ a, e, i, raan: 0.4, argp, M: 0 }, E)));
    }
  }
  if (!(worst < 1e-6)) throw new Error(`Brouwer's term transcribed wrongly: ${worst} m from the app's`);
}

// ─── the pairs ──────────────────────────────────────────────────────────────
const TARGETS = [
  [0, 280, 'hi', 2], [0, 280, 'hi', 30], [0, 280, 'hi', 90],
  [280, 330, 'lo', 5], [280, 330, 'mid', 20], [280, 330, 'hi', 60],
  [330, 400, 'lo', 10], [330, 400, 'lo', 90], [330, 400, 'mid', 45], [330, 400, 'hi', 10], [330, 400, 'mid', 5],
  [400, 480, 'lo', 2], [400, 480, 'lo', 30], [400, 480, 'mid', 60], [400, 480, 'hi', 90],
  [480, 560, 'lo', 10], [480, 560, 'lo', 90], [480, 560, 'mid', 45],
  [560, 900, 'lo', 30], [560, 900, 'lo', 90],
];
const E_BINS = { lo: [0, 0.005], mid: [0.005, 0.03], hi: [0.03, 0.09] };
const LEADS = ['5y', '3y', '1y', '180d'];
const objects = [...dev.objects].sort((x, y) => x.norad - y.norad);
// every pair of sets of one lead that a target could take: the first set in a height and an eccentricity bin, both
// sets' e under 0.09, a fall between them, 2 to 90 days apart
const candidates = [];
for (const o of objects) {
  for (const lead of LEADS) {
    const L = o.leads[lead];
    if (!L) continue;
    const pts = L.sets.map(pointOf);
    for (let k = 0; k < pts.length; k++) {
      for (let m = k + 1; m < pts.length; m++) {
        const p = pts[k], q = pts[m], g = q.t - p.t;
        if (g >= 2 && g <= 90 && p.e < 0.09 && q.e < 0.09 && q.a < p.a) candidates.push({ o, lead, k, j: m, p, q, gap: g, hp: (p.a * (1 - p.e) - R_HEIGHT) / 1e3 });
      }
    }
  }
}
// for each target: of the objects not yet used, the first (by catalogue number, then lead, then set) whose gap is
// within a quarter of the target's (a day at least); else the nearest gap of any object not yet used; else of any
const used = new Set();
const pairs = [];
for (const [lo, hi, eb, gap] of TARGETS) {
  const fits = candidates.filter((c) => c.hp >= lo && c.hp < hi && c.p.e >= E_BINS[eb][0] && c.p.e < E_BINS[eb][1]);
  const tol = Math.max(1, gap / 4);
  const fresh = fits.filter((c) => !used.has(c.o.norad));
  const nearest = (cs) => cs.reduce((b, c) => (b === null || Math.abs(c.gap - gap) < Math.abs(b.gap - gap) ? c : b), null);
  const best = fresh.find((c) => Math.abs(c.gap - gap) <= tol) ?? nearest(fresh) ?? nearest(fits);
  if (!best) throw new Error(`no pair for ${lo}-${hi} km, e ${eb}, ${gap} d`);
  used.add(best.o.norad);
  pairs.push({ target: { height: [lo, hi], e: eb, gap }, ...best });
}

const rows = [];
for (const { target, o, lead, k, j, p, q } of pairs) {
  const t0 = performance.now();
  const m = quadrature(p, q, 30, brouwerDr);
  const m60 = quadrature(p, q, 60, brouwerDr);
  const lane = quadrature(p, q, 120, laneDr), b120 = quadrature(p, q, 120, brouwerDr), none = quadrature(p, q, 120, null);
  const sets = o.leads[lead].sets;
  rows.push({
    norad: o.norad, name: o.name, lead, index: [k, j], target,
    sets: [sets[k], sets[j]].map(({ line1, line2 }) => ({ line1, line2 })),
    gapDays: q.t - p.t, perigeeKm: (p.a * (1 - p.e) - R_HEIGHT) / 1e3, e: p.e, fall: p.a - q.a,
    m, step60: m60 / m - 1, laneRadius: lane / b120 - 1, noRadius: none / b120 - 1,
  });
  process.stderr.write(`${o.norad} ${lead} ${(q.t - p.t).toFixed(1)} d ${rows.at(-1).perigeeKm.toFixed(0)} km e ${p.e.toFixed(4)}: M ${m.toExponential(6)} (${((performance.now() - t0) / 1000).toFixed(1)} s)\n`);
}

const fixture = {
  meta: {
    what: 'H1 of S20-3B-OE9 section 11: M between two element sets for B = 1 by the reference author\'s own quadrature in time (make_h1_fixture.mjs)',
    recordedAt: head,
    development: { file: 'development.json.gz', sha256: createHash('sha256').update(devBytes).digest('hex') },
    step: '30 s through the span, the satellite on the orbit section 11 gives, its own UT and indices, the radius by Brouwer\'s short-period term',
    units: 'm, for B = 1 m2/kg; step60, laneRadius and noRadius are relative differences from m (the last two at 120 s against the same at 120 s)',
  },
  pairs: rows,
};
fs.writeFileSync(process.argv[2], JSON.stringify(fixture, null, 1) + '\n');
