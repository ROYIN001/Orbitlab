// node run.mjs <part>   with part one of: proofs, identity, today, noise, variants-mean, variants-cowell, cowell-after
// Writes parts/<part>.json; merge.mjs joins them into results.json. Read-only on the repository.
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildCases } from './cases.mjs';

const part = process.argv[2];
const today = await import('./bundle-today.mjs');
const vb = await import('./bundle-variant.mjs');
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const cases = buildCases(today).filter((c) => !only || only.has(c.id));
const DEG = 180 / Math.PI;
const C_LIGHT = 299792458;

// ─── the variants (section 3 of the brief) ──────────────────────────────────
const A = { gm: 3.986004415e14, re: 6378136.3, j2: 1.0826261738e-3 };
const J34 = { j3: -2.5324105e-6, j4: -1.6198976e-6 }; // inventory 3.1 (EGM2008 C20..C40 as -C_n0 sqrt(2n+1))
const B = { earthFixed: 'teme' };
const Cg = { geodesy: 'base' };
const D = { omega: 7.292115146706979e-5 };
const E = { muMoon: 4.902800066e12, pSun: 1361 / C_LIGHT, sunMoon: 'base' };
export const VARIANTS = {
  a: { ...A, what: 'GM, radius, J2 to EGM2008 (field, secular rates, two-body conversions, drag da)' },
  a_gm: { gm: A.gm, what: 'a, GM alone' },
  a_re: { re: A.re, what: 'a, field radius alone' },
  a_j2: { j2: A.j2, what: 'a, J2 alone' },
  a_heightR: { ...A, heightR: A.re, what: 'a, and the radius also in heights, the re-entry line and the shadow (sub-variant)' },
  a_j34: { ...A, ...J34, what: 'a with J3 and J4 of EGM2008 (Cowell cases; the mean method reads neither)', cowellOnly: true },
  b: { ...B, what: 'density Earth-fixed position by framesAt temeToItrf, dut1 and pole from the app table' },
  b_tod: { earthFixed: 'tod', what: 'b with the state taken as true of date (pole * R3(GAST))' },
  b_dutp: { ...B, dut1Override: 0.9, what: 'b with dut1 = +0.9 s (bound)' },
  b_dutm: { ...B, dut1Override: -0.9, what: 'b with dut1 = -0.9 s (bound)' },
  b_zero: { ...B, dut1Override: 0, poleZero: true, what: 'b with dut1 = 0, no pole (gmst82 against today gmst: should be ~nothing)' },
  c: { ...Cg, what: 'geodetic height and latitude by the base geodeticFromEcef' },
  d: { ...D, what: 'air rotation rate 7.292115146706979e-5' },
  e_moon: { muMoon: E.muMoon, what: 'Moon GM 4.902800066e12', cowellOnly: true },
  e_psun: { pSun: E.pSun, what: 'radiation pressure 1361/c', cowellOnly: true },
  e_sunmoon: { sunMoon: 'base', what: 'Sun and Moon from base sunState/moonState (TT), GCRF turned to TEME of date', cowellOnly: true },
  e_tt: { seriesTT: true, what: 'today series read at TT instead of UTC', cowellOnly: true },
  f: { ...A, ...B, ...Cg, ...D, what: 'a+b+c+d together (the mean cases\' "all")' },
  f_dutp: { ...A, ...B, ...Cg, ...D, dut1Override: 0.9, what: 'f with dut1 = +0.9 s' },
  f_dutm: { ...A, ...B, ...Cg, ...D, dut1Override: -0.9, what: 'f with dut1 = -0.9 s' },
  f_cowell: { ...A, ...J34, ...B, ...Cg, ...D, ...E, what: 'a (with J3, J4) + b + c + d + e together (the Cowell cases\' "all")', cowellOnly: true },
};
const cfgOf = (v) => Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'what' && k !== 'cowellOnly'));

// ─── running ────────────────────────────────────────────────────────────────
const summary = (res, opt) => {
  const s = res.samples.at(-1);
  return {
    lifetime: res.lifetime, steps: res.steps, nSamples: res.samples.length, duration: opt.duration,
    final: { t: s.t, a: s.a, e: s.e, iDeg: s.i * DEG, raanDeg: s.raan * DEG, argpDeg: s.argp * DEG, perigeeAlt: s.perigeeAlt, apogeeAlt: s.apogeeAlt },
  };
};
function runOn(app, c, opts = {}) {
  const t0 = performance.now();
  let out;
  if (c.kind === 'ballistic') out = { B: app.ballisticFromSets(c.sets, c.activity) };
  else {
    const { r0, v0, jd0 } = c.req;
    const options = { ...c.req.options, ...(opts.options ?? {}) };
    const s = opts.start ?? { r0, v0, jd0 };
    const res = app.propagate(s.r0, s.v0, s.jd0, options);
    out = summary(res, options);
    if (opts.keepRaw) out.raw = JSON.stringify(res);
  }
  out.seconds = (performance.now() - t0) / 1000;
  return out;
}
const isCowell = (c) => c.kind === 'run' && c.req.options.method === 'cowell';
/** the request with the other method: Cowell at 1e-9 with untilDown for a mean case; mean for a Cowell case */
const otherMethod = (c) => isCowell(c)
  ? { options: { method: 'mean' } }
  : { options: { method: 'cowell', tolerance: 1e-9, untilDown: true } };
const COWELL_COUNTERPART_MAX_DAYS = 400;

/** the start carried `dt` s along the two-body orbit (app GM) and the date moved with it */
function shifted(c, dt) {
  const { r0, v0, jd0 } = c.req;
  const s = today.keplerUniversal({ r: { x: r0[0], y: r0[1], z: r0[2] }, v: { x: v0[0], y: v0[1], z: v0[2] } }, dt, today.MU_EARTH);
  return { r0: [s.r.x, s.r.y, s.r.z], v0: [s.v.x, s.v.y, s.v.z], jd0: jd0 + dt / 86400 };
}

const out = { part, made: new Date().toISOString(), node: process.version };
const log = (...a) => console.log(...a);

if (part === 'proofs') {
  const P = {};
  // literals of cfg.ts against the original modules
  P.todayLiterals = { cfg: vb.TODAY, original: { MU_EARTH: today.MU_EARTH, R_EARTH: today.R_EARTH, J2_EARTH: today.J2_EARTH, OMEGA_EARTH: today.OMEGA_EARTH, J3_EARTH: today.J3_EARTH, J4_EARTH: today.J4_EARTH, MU_MOON: today.MU_MOON, P_SUN: today.P_SUN } };
  P.todayLiterals.equal = vb.TODAY.gm === today.MU_EARTH && vb.TODAY.re === today.R_EARTH && vb.TODAY.j2 === today.J2_EARTH && vb.TODAY.omega === today.OMEGA_EARTH
    && vb.TODAY.j3 === today.J3_EARTH && vb.TODAY.j4 === today.J4_EARTH && vb.TODAY.muMoon === today.MU_MOON && vb.TODAY.pSun === today.P_SUN;
  // a: J2..J4 from the bundled EGM2008 coefficients, and the field's GM and radius
  const c = today.EGM2008_20.c, at = (n) => (n * (n + 1)) / 2;
  P.a = { egm2008: { gm: today.EGM2008_20.gm, radius: today.EGM2008_20.radius, J2: -c[at(2)] * Math.sqrt(5), J3: -c[at(3)] * Math.sqrt(7), J4: -c[at(4)] * Math.sqrt(9) }, used: { ...A, ...J34 } };
  const r = [6778137, 1.2e6, 2.1e6];
  vb.setCfg({}); const g0 = vb.gravityAcceleration(r, true, true);
  vb.setCfg(cfgOf(VARIANTS.a_j34)); const g1 = vb.gravityAcceleration(r, true, true);
  P.a.accelAtPoint = { r, today: g0, variant: g1, diff: g0.map((x, k) => g1[k] - x) };
  // the node rate the mean method uses, 400 km 51.6 deg, 1 day, J2 only, no drag
  const nodeRate = (cfg) => {
    vb.setCfg(cfg);
    const { r: rr, v } = today.stateFromElements(today.R_EARTH + 400e3, 0, 51.6 / DEG, 0, 0, 0);
    const res = vb.propagate([rr.x, rr.y, rr.z], [v.x, v.y, v.z], 2461304.5, { method: 'mean', duration: 86400, forces: { j2: true, j3j4: false, drag: false, sun: false, moon: false, srp: false, activity: today.ECSS_LEVELS.moderate }, spacecraft: { mass: 1, area: 0, cd: 0, cr: 0 }, samples: 1 });
    const s = res.samples.at(-1);
    return { raanDegPerDay: (Math.atan2(Math.sin(s.raan), Math.cos(s.raan))) * DEG, argpDegPerDay: s.argp * DEG, a: s.a };
  };
  P.a.meanRates = { today: nodeRate({}), variant: nodeRate(cfgOf(VARIANTS.a)) };
  // b: one inertial point at JD0 + 0.3 d in the Earth-fixed frame, today and by framesAt
  const jd = 2461304.8;
  const p = [6778137 * Math.cos(0.7), 6778137 * Math.sin(0.7), 1.5e6];
  const th = today.gmst(jd);
  const todayEf = [Math.cos(th) * p[0] + Math.sin(th) * p[1], -Math.sin(th) * p[0] + Math.cos(th) * p[1], p[2]];
  P.b = { jd, point: p, eop: vb.eopFor(jd), todayEcef: todayEf, gmstToday: th, eopTable: { from: vb.EOP_TABLE.from, days: vb.EOP_TABLE.dut1.length } };
  for (const k of ['b', 'b_tod', 'b_dutp', 'b_dutm', 'b_zero']) {
    vb.setCfg(cfgOf(VARIANTS[k]));
    const e = vb.toItrf(p, jd);
    P.b[k] = { ecef: e, diffM: Math.hypot(e[0] - todayEf[0], e[1] - todayEf[1], e[2] - todayEf[2]), gmst82: vb.framesFor(jd).f.gmst82, gst: vb.framesFor(jd).f.gst };
    const mi = vb.msisInput(p, jd, today.ECSS_LEVELS.moderate);
    P.b[k].msis = { lon: mi.lon, lat: mi.lat, alt: mi.alt, lst: mi.lst };
  }
  vb.setCfg({}); const m0 = vb.msisInput(p, jd, today.ECSS_LEVELS.moderate); P.b.todayMsis = { lon: m0.lon, lat: m0.lat, alt: m0.alt, lst: m0.lst };
  // c: heights of points by both routines
  P.c = [];
  for (const [latDeg, h] of [[0, 300e3], [45, 300e3], [60, 300e3], [80, 150e3], [89.9, 400e3]]) {
    const la = latDeg / DEG, N = 6378137 / Math.sqrt(1 - 0.0066943799901413165 * Math.sin(la) ** 2);
    const x = (N + h) * Math.cos(la), z = (N * (1 - 0.0066943799901413165) + h) * Math.sin(la);
    const t2 = today.geodetic(x, 0, z), b2 = today.geodeticFromEcef({ x, y: 0, z });
    P.c.push({ latDeg, h, twoPass: { h: t2.h, latDeg: t2.lat * DEG }, base: { h: b2.h, latDeg: b2.lat * DEG }, dhMm: (b2.h - t2.h) * 1e3, dLatDeg: (b2.lat - t2.lat) * DEG });
  }
  vb.setCfg(cfgOf(VARIANTS.c)); const mc = vb.msisInput(p, jd, today.ECSS_LEVELS.moderate);
  P.c.push({ msisToday: P.b.todayMsis, msisVariant: { lon: mc.lon, lat: mc.lat, alt: mc.alt } });
  // d
  P.d = { today: vb.TODAY.omega, variant: D.omega, base: today.EARTH_ROTATION_RATE };
  const rv = [6778137, 0, 0], vv = [0, 7000, 3000];
  vb.setCfg({}); const d0 = vb.acceleration(rv, vv, jd, { j2: false, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity: today.ECSS_LEVELS.moderate }, { mass: 1, area: 1, cd: 2.2, cr: 1.3 });
  vb.setCfg(cfgOf(VARIANTS.d)); const d1 = vb.acceleration(rv, vv, jd, { j2: false, j3j4: false, drag: true, sun: false, moon: false, srp: false, activity: today.ECSS_LEVELS.moderate }, { mass: 1, area: 1, cd: 2.2, cr: 1.3 });
  P.d.dragAccel = { today: d0, variant: d1, relDiff: (Math.hypot(...d1) - Math.hypot(...d0)) / Math.hypot(...d0) };
  // e
  const ang = (u, w) => Math.acos(Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (Math.hypot(...u) * Math.hypot(...w)))) * DEG;
  vb.setCfg({});
  const sS = today.sunPosition(jd), mS = today.moonPosition(jd), sT = today.sunPosition(vb.ttOf(jd)), mT = today.moonPosition(vb.ttOf(jd));
  const bm = vb.sunMoonTeme(jd);
  P.e = { muMoon: { today: today.MU_MOON, variant: E.muMoon }, pSun: { today: today.P_SUN, variant: E.pSun }, jd, ttMinusUtcS: (vb.ttOf(jd) - jd) * 86400,
    sunAngleDeg_seriesVsBaseTeme: ang(sS, bm.sun), moonAngleDeg_seriesVsBaseTeme: ang(mS, bm.moon),
    sunDistRel: Math.hypot(...bm.sun) / Math.hypot(...sS) - 1, moonDistKm: (Math.hypot(...bm.moon) - Math.hypot(...mS)) / 1e3,
    sunAngleDeg_TTvsUTC: ang(sS, sT), moonAngleDeg_TTvsUTC: ang(mS, mT) };
  // EOP quality at each case's start
  P.eopAtStart = Object.fromEntries(cases.filter((c) => c.kind === 'run').map((c) => [c.id, { jd0: c.req.jd0, ...vb.eopFor(c.req.jd0) }]));
  vb.setCfg({});
  out.proofs = P;
}

if (part === 'identity') {
  // the variant bundle at TODAY against the repository's code, bit for bit, every case (and the other method)
  vb.setCfg({});
  out.identity = cases.map((c) => {
    if (c.kind === 'ballistic') { const t = today.ballisticFromSets(c.sets, c.activity), v = vb.ballisticFromSets(c.sets, c.activity); return { id: c.id, same: Object.is(t, v), today: t, variant: v }; }
    const t = runOn(today, c, { keepRaw: true }), v = runOn(vb, c, { keepRaw: true });
    const r = { id: c.id, same: t.raw === v.raw };
    if (!isCowell(c) && !(t.lifetime !== null && t.lifetime / 86400 <= COWELL_COUNTERPART_MAX_DAYS)) return r;
    const t2 = runOn(today, c, { ...otherMethod(c), keepRaw: true }), v2 = runOn(vb, c, { ...otherMethod(c), keepRaw: true });
    r.otherMethodSame = t2.raw === v2.raw;
    return r;
  });
  log(out.identity.map((x) => `${x.id}:${x.same}${'otherMethodSame' in x ? '/' + x.otherMethodSame : ''}`).join(' '));
}

if (part === 'today') {
  vb.setCfg({});
  out.today = {};
  for (const c of cases) {
    const own = runOn(today, c);
    const r = { id: c.id, from: c.from, method: c.kind === 'ballistic' ? 'mean (fit)' : c.req.options.method, own };
    if (c.kind === 'run' && (isCowell(c) || (own.lifetime !== null && own.lifetime / 86400 <= COWELL_COUNTERPART_MAX_DAYS))) {
      r.other = runOn(today, c, otherMethod(c));
      r.otherWhat = isCowell(c) ? 'mean method, same request' : 'Cowell, same request and forces, tolerance 1e-9, untilDown';
    }
    out.today[c.id] = r;
    log(c.id, JSON.stringify({ L: own.lifetime ?? own.B, other: r.other?.lifetime }));
  }
}

if (part === 'noise') {
  out.noise = {};
  for (const c of cases) {
    if (c.kind === 'ballistic') {
      const rev = today.ballisticFromSets([...c.sets].reverse(), c.activity);
      out.noise[c.id] = { setsReversed: rev, note: 'fit stops at |log(t/t1)| < 1e-4 (ballistic.ts:107): 0.01 % in time, about as much in B' };
      continue;
    }
    const base = runOn(today, c);
    const o = c.req.options;
    const probes = {
      samples: runOn(today, c, { options: { samples: (o.samples ?? 600) * 2 + 1 } }),
      horizon: runOn(today, c, { options: { duration: o.duration * 1.25 } }),
      shiftP1: runOn(today, c, { start: shifted(c, 1) }),
      shiftM1: runOn(today, c, { start: shifted(c, -1) }),
    };
    const shiftOf = { shiftP1: 1, shiftM1: -1 };
    const d = {};
    for (const [k, p] of Object.entries(probes)) {
      d[k] = { lifetime: p.lifetime, dLife: (base.lifetime === null || p.lifetime === null) ? null : p.lifetime + (shiftOf[k] ?? 0) - base.lifetime, final: p.final };
    }
    out.noise[c.id] = { base, probes: d };
    log(c.id, Object.entries(d).map(([k, v]) => `${k}:${v.dLife === null ? 'null' : v.dLife.toFixed(1)}`).join(' '));
  }
}

if (part === 'variants-mean' || part === 'variants-cowell') {
  const want = part === 'variants-mean' ? (c) => !isCowell(c) : isCowell;
  out.variants = {};
  for (const c of cases.filter(want)) {
    out.variants[c.id] = {};
    for (const [k, v] of Object.entries(VARIANTS)) {
      if (v.cowellOnly && !isCowell(c)) continue;
      vb.setCfg(cfgOf(v));
      out.variants[c.id][k] = runOn(vb, c);
    }
    vb.setCfg({});
    out.variants[c.id].today = runOn(vb, c);
    log(c.id, Object.entries(out.variants[c.id]).map(([k, r]) => `${k}:${(r.lifetime ?? r.B ?? 'up')}`).join(' '));
  }
}

if (part === 'cowell-after') {
  // the Cowell counterparts again, with every change (f_cowell, i.e. what the package's Cowell would carry
  // short of the degree-20 field and the new integrator), and the mean method under f
  out.after = {};
  for (const c of cases) {
    if (c.kind !== 'run') continue;
    vb.setCfg({});
    const own = runOn(vb, c);
    if (!(isCowell(c) || (own.lifetime !== null && own.lifetime / 86400 <= COWELL_COUNTERPART_MAX_DAYS))) continue;
    vb.setCfg(cfgOf(VARIANTS.f));
    const meanF = isCowell(c) ? runOn(vb, c, otherMethod(c)) : runOn(vb, c);
    vb.setCfg(cfgOf(VARIANTS.f_cowell));
    const cowF = isCowell(c) ? runOn(vb, c) : runOn(vb, c, otherMethod(c));
    out.after[c.id] = { meanF, cowellFcowell: cowF };
    log(c.id, meanF.lifetime, cowF.lifetime);
  }
  vb.setCfg({});
}

mkdirSync('parts', { recursive: true });
const tag = only ? `${part}--${[...only].join('_')}` : part;
out.part = tag;
writeFileSync(`parts/${tag}.json`, JSON.stringify(out, null, 1));
log('wrote', `parts/${tag}.json`);
