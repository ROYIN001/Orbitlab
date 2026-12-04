// node record.mjs <out-folder> : the app side of the W-L reference measurements (docs/development/plan/S20-WL.md
// section 4, items 4a, 4b, 4f, 4j, 4k; docs/development/reports/W-L-measure-refs.md). Evidence only: no test
// reads it. It reads <out-folder>/app.mjs (and, if present, <out-folder>/parked-nozzle.mjs) as build.mjs makes
// them, evaluates today's code at the points the Python scripts compare with their references, and writes JSON
// files into <out-folder>; nothing is written into the repository. About 20 s on one core.
//
//   pads.json      4a: the 20 sites of src/data/sites.ts (and their named pads): groundPositionEci at theta = 0
//                  (so in the Earth-fixed frame), the pad unit vector of simulation.ts:291, and the two forward
//                  WGS-84 codes (base ecefFromGeodetic, orbit/applications geodeticToEcef).
//   angle.json     4a: each D01 fleet case flown (the 27 rows) and the four 4b flights: launch time, plan.gmst0,
//                  the flight's two angles (gmst0 + OMEGA_EARTH t, and gmst(julianDate + t/86400)) at t = 0, the
//                  flight's end, 1 h, 10 h and 30 h; and the D01 fingerprint of each, flown through the recorder
//                  bundle, against the one pinned in tests/d01-fleet-fingerprint.test.ts.
//   sun.json       4a: sunDirectionEci, sunRightAscension, the mean Sun of orbit/kepler.ts, and the base's sunState
//                  turned by biasPrecessionNutation, at named dates and at 2,600 instants from 1957 to 2100.
//   flight-<case>.json  4b: every step of the flight: times, status, start and end state, the thrust after the
//                  step, the mode (rk4 with the four evaluations of the app's own force closure, kepler, or other)
//                  and the residual of the RK4 step rebuilt from those evaluations; plan.gmst0. Three of them
//                  are also the "recorded ascents" of 4a's vertical.
//   geodesy.json   4f: seeded points from -10 km to 2,000 km, every latitude, through the three WGS-84 codes and
//                  the flight's sphere (eciToLatLon); ns per call of each.
//   density.json   4k: Launch's atmosphere() and the lifetime model's airDensity() at the same states.
//   engines.json   4j: every engine the built-in vehicles and the parts catalogue fly: today's engineThrust at
//                  sea level and in vacuum, at full and at the minimum throttle; the parked branch's
//                  engineThrustAt and nozzle model at the same points when parked-nozzle.mjs exists.
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
const OUT = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('usage: node record.mjs <out-folder>');
const app = await import(pathToFileURL(resolve(OUT, 'app.mjs')).href);
const parked = existsSync(resolve(OUT, 'parked-nozzle.mjs')) ? await import(pathToFileURL(resolve(OUT, 'parked-nozzle.mjs')).href) : null;
const ROOT = resolve(fileURLToPath(import.meta.url), '../../../../../..');
const DEG = Math.PI / 180;
const save = (name, obj) => { writeFileSync(resolve(OUT, name), JSON.stringify(obj)); console.log('wrote', name); };
const jdOf = (ms) => ms / 86400000 + 2440587.5;
const v = (p) => [p.x, p.y, p.z];

// ---------------------------------------------------------------- 4a pads
{
  const rows = [];
  for (const s of app.SITES) {
    const pads = [{ id: s.id, name: s.name, latitude: s.latitude, longitude: s.longitude }, ...(s.pads ?? []).map((p) => ({ ...p, id: `${s.id}/${p.id}` }))];
    for (const p of pads) {
      const lat = p.latitude * DEG, lon = p.longitude * DEG, h = s.altitude;
      rows.push({
        site: s.id, pad: p.id, lat: p.latitude, lon: p.longitude, h,
        app: v(app.groundPositionEci(lat, lon, h, 0)),
        padUnit: [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)],
        base: v(app.ecefFromGeodetic(lat, lon, h)),
        applications: v(app.applicationsGeodeticToEcef({ lat, lon, h })),
      });
    }
  }
  save('pads.json', { R_EARTH: app.R_EARTH, rows });
}

// ---------------------------------------------------------------- flights (4a angle, 4a vertical, 4b)
const d01Text = readFileSync(resolve(ROOT, 'tests/d01-fleet-fingerprint.test.ts'), 'utf8');
const D01 = Object.fromEntries([...d01Text.matchAll(/^\s+'([a-z0-9]+\/[a-z]+\/\d+)': '([0-9a-f]{16})',$/gm)].map((m) => [m[1], m[2]]));
const cases = app.allCases();
const FLIGHTS_4B = ['falcon9/iss/50', 'soyuz21a/iss/50', 'ariane64/gto/50', 'vegac/sso/50'];
const angleRows = [];
const close = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
for (const key of [...Object.keys(D01), ...FLIGHTS_4B.filter((k) => !(k in D01))]) {
  const c = cases.find((x) => app.caseKey(x) === key);
  if (!c) { angleRows.push({ key, missing: true }); continue; }
  const want4b = FLIGHTS_4B.includes(key);
  const sampler = new app.FingerprintSampler((sim) => [sim.state.t, sim.state.r, sim.state.v]);
  const steps = [];
  let prev = null;
  app.REC.calls = []; app.REC.on = want4b;
  const sim = app.flyCase(c, 'cubesats', undefined, (s) => {
    sampler.observe(s);
    if (!want4b) return;
    const st = s.state;
    const now = { t: st.t, status: st.status, r: { ...st.r }, v: { ...st.v }, thrust: st.thrust, mass: st.mass, theta: st.theta };
    if (prev) {
      const h = now.t - prev.t;
      const call = app.REC.calls.find((k) => k.ev.length === 4 && k.ev[0][0] === prev.t
        && k.ev[0][1] === prev.r.x && k.ev[0][2] === prev.r.y && k.ev[0][3] === prev.r.z
        && k.ev[0][4] === prev.v.x && k.ev[0][5] === prev.v.y && k.ev[0][6] === prev.v.z);
      const row = { t0: prev.t, t1: now.t, s0: prev.status, s1: now.status, r0: v(prev.r), v0: v(prev.v), r1: v(now.r), v1: v(now.v),
        thrust0: prev.thrust, thrust1: now.thrust, mass1: now.mass, theta1: now.theta, mode: 'other' };
      if (call) {
        const e = call.ev;
        const rp = [0, 1, 2].map((i) => prev.r[['x', 'y', 'z'][i]] + (h / 6) * (e[0][4 + i] + 2 * e[1][4 + i] + 2 * e[2][4 + i] + e[3][4 + i]));
        const vp = [0, 1, 2].map((i) => prev.v[['x', 'y', 'z'][i]] + (h / 6) * (e[0][7 + i] + 2 * e[1][7 + i] + 2 * e[2][7 + i] + e[3][7 + i]));
        row.mode = 'rk4'; row.useJ2 = call.useJ2;
        // non-gravitational acceleration at the four evaluations: [t, ax, ay, az]
        row.ang = e.map((q) => [q[0], q[7] - q[10], q[8] - q[11], q[9] - q[12]]);
        row.resR = Math.hypot(rp[0] - now.r.x, rp[1] - now.r.y, rp[2] - now.r.z);
        row.resV = Math.hypot(vp[0] - now.v.x, vp[1] - now.v.y, vp[2] - now.v.z);
      } else if (h > 0) {
        const k = app.propagateKepler(prev.r, prev.v, h);
        if (close(k.r, now.r) && close(k.v, now.v)) row.mode = 'kepler';
      }
      steps.push(row);
    }
    prev = now;
    app.REC.calls = [];
  });
  app.REC.on = false;
  const fp = await sampler.digest(sim);
  const lt = sim.cfg.launchTime.getTime();
  const at = (t) => ({ t, flight: sim.plan.gmst0 + app.OMEGA_EARTH * t, gmstJd: app.gmst(app.julianDate(sim.cfg.launchTime) + t / 86400) });
  angleRows.push({ key, orbit: c.orbit, launchMs: lt, launchIso: sim.cfg.launchTime.toISOString(), gmst0: sim.plan.gmst0, tEnd: sim.state.t,
    fingerprint: fp, pinned: D01[key] ?? null, samples: [0, sim.state.t, 3600, 36000, 108000].map(at) });
  if (want4b) {
    save(`flight-${key.replaceAll('/', '_')}.json`, { key, launchMs: lt, gmst0: sim.plan.gmst0, OMEGA_EARTH: app.OMEGA_EARTH,
      MU_EARTH: app.MU_EARTH, R_EARTH: app.R_EARTH, J2_EARTH: app.J2_EARTH, events: sim.events.map((e) => [e.key, e.t]), steps });
  }
}
save('angle.json', { OMEGA_EARTH: app.OMEGA_EARTH, rows: angleRows });

// ---------------------------------------------------------------- 4a Sun
{
  const named = {
    'fleet LAUNCH_TIME 2026-09-15 12:00': Date.UTC(2026, 8, 15, 12),
    'd06 2026-10-01 12:00': Date.UTC(2026, 9, 1, 12),
    'passes 2026-09-21 00:00': Date.UTC(2026, 8, 21),
    'eclipse 2027-03-20 20:25': Date.UTC(2027, 2, 20, 20, 25),
    'eclipse 2027-06-21 14:11': Date.UTC(2027, 5, 21, 14, 11),
    'Apollo 11 1969-07-16 13:32': Date.UTC(1969, 6, 16, 13, 32),
    'Sputnik-1 1957-10-04 19:28': Date.UTC(1957, 9, 4, 19, 28, 34),
  };
  for (const r of angleRows) if (r.orbit === 'sso') named[`${r.key} launch`] = r.launchMs;
  const t0 = Date.UTC(1957, 0, 1), t1 = Date.UTC(2100, 11, 31);
  const N = 2600;
  const instants = [...Object.entries(named).map(([name, ms]) => ({ name, ms }))];
  for (let k = 0; k < N; k++) instants.push({ name: null, ms: t0 + ((t1 - t0) * (k + 0.37)) / N });
  const rows = instants.map(({ name, ms }) => {
    const jd = jdOf(ms);
    const utc = app.jd2(jd);
    const tt = app.utcToTt(utc);
    const s = app.sunState(tt).r;
    const m = app.biasPrecessionNutation(tt);
    return { name, ms, jd, app: v(app.sunDirectionEci(jd)), appRa: app.sunRightAscension(jd), meanRa: app.meanSunRightAscension(jd),
      baseGcrf: v(s), baseOfDate: v(app.matVec(m, s)), tt: [tt.a, tt.b] };
  });
  // every day of 2026 at 12:00 UTC: the true Sun's right ascension the Launch planner aims at and the mean Sun's
  const eot = [];
  for (let d = 0; d < 365; d++) { const jd = jdOf(Date.UTC(2026, 0, 1 + d, 12)); eot.push([jd, app.sunRightAscension(jd), app.meanSunRightAscension(jd)]); }
  save('sun.json', { rows, eot });
}

// ---------------------------------------------------------------- 4f geodesy
{
  let seed = 20261201;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pts = [];
  const heights = [-10e3, -1e3, 0, 1e3, 10e3, 50e3, 86e3, 120e3, 200e3, 400e3, 800e3, 1200e3, 2000e3];
  const lats = [-90, -89.999, -89, -75, -60, -45.965, -30, -15, -1e-6, 0, 1e-6, 5.236, 13.72, 28.562, 34.632, 45.965, 51.884, 62.925, 75, 89, 89.999, 90];
  for (const h of heights) for (const la of lats) pts.push([la * DEG, (rnd() * 360 - 180) * DEG, h]);
  for (let k = 0; k < 4000; k++) pts.push([Math.asin(2 * rnd() - 1), (rnd() * 360 - 180) * DEG, -10e3 + rnd() * 2010e3]);
  const rows = pts.map(([lat, lon, h]) => {
    const b = app.ecefFromGeodetic(lat, lon, h);
    const a = app.applicationsGeodeticToEcef({ lat, lon, h });
    const ib = app.geodeticFromEcef(b);
    const ip = app.physicsGeodetic(b.x, b.y, b.z);
    const sp = app.eciToLatLon(b, 0);
    return { lat, lon, h, base: v(b), applications: v(a), invBase: [ib.lat, ib.lon, ib.h], invPhysics: [ip.lat, ip.h], sphere: [sp.lat, sp.lon, sp.alt] };
  });
  // ns per call, median of 7 runs of 200,000 calls each, after a warm-up
  const xs = rows.map((r) => ({ x: r.base[0], y: r.base[1], z: r.base[2] }));
  const ll = rows.map((r) => [r.lat, r.lon, r.h]);
  const time = (f) => {
    const n = 200000, runs = [];
    let sink = 0;
    for (let w = 0; w < 2; w++) for (let i = 0; i < n; i++) sink += f(i % xs.length);
    for (let k = 0; k < 7; k++) { const t = process.hrtime.bigint(); for (let i = 0; i < n; i++) sink += f(i % xs.length); runs.push(Number(process.hrtime.bigint() - t) / n); }
    runs.sort((a, b) => a - b);
    return { ns: runs[3], spread: [runs[0], runs[6]], sink: sink > 0 };
  };
  const timing = {
    'base geodeticFromEcef': time((i) => app.geodeticFromEcef(xs[i]).h),
    'physics geodetic (two Bowring passes)': time((i) => app.physicsGeodetic(xs[i].x, xs[i].y, xs[i].z).h),
    'sphere eciToLatLon': time((i) => app.eciToLatLon(xs[i], 0).alt),
    'base ecefFromGeodetic': time((i) => app.ecefFromGeodetic(ll[i][0], ll[i][1], ll[i][2]).x),
    'applications geodeticToEcef': time((i) => app.applicationsGeodeticToEcef({ lat: ll[i][0], lon: ll[i][1], h: ll[i][2] }).x),
    'sphere groundPositionEci': time((i) => app.groundPositionEci(ll[i][0], ll[i][1], ll[i][2], 0).x),
  };
  save('geodesy.json', { rows, timing, node: process.version });
}

// ---------------------------------------------------------------- 4k density
{
  const ms = Date.UTC(2026, 8, 15, 12);
  const utc = app.jd2(jdOf(ms));
  // TEME and the Earth-fixed frame differ here by the sidereal angle only (zero Earth orientation in airDensity);
  // a point at Earth-fixed longitude lon is put at TEME longitude lon + gmst1982(UT1 = UTC).
  const theta = app.gmst1982(utc);
  const heights = [];
  for (let h = 86; h <= 1000; h += h < 200 ? 2 : h < 500 ? 10 : 25) heights.push(h);
  const lats = [0, 28.5, 51.6, 80];
  const lons = [0, 90, 180, 270]; // Earth-fixed: at 12:00 UTC, local solar times about 12, 18, 0 and 6 h
  const rows = [];
  for (const h of heights) {
    const r = app.R_EARTH + h * 1e3; // the same radius the flight's sphere calls height h
    const launchSphere = app.atmosphere(h * 1e3).rho;
    for (const la of lats) for (const lo of lons) {
      const lam = lo * DEG + theta;
      const p = { x: r * Math.cos(la * DEG) * Math.cos(lam), y: r * Math.cos(la * DEG) * Math.sin(lam), z: r * Math.sin(la * DEG) };
      const geo = app.geodeticFromEcef(p).h;
      const msis = Object.fromEntries(Object.entries(app.ECSS_LEVELS).map(([k, i]) => [k, app.airDensity([p.x, p.y, p.z], utc, i)]));
      rows.push({ h, lat: la, lon: lo, launchSphere, launchGeodetic: app.atmosphere(geo).rho, geodeticH: geo, msis });
    }
  }
  // Orbit averages along circular orbits of radius R_EARTH + h, inclined 51.6 deg, 72 points a revolution, the
  // node at four right ascensions (local times of the node about 12, 18, 0, 6 h): what a decay over days sees.
  const orbitAvg = [];
  for (const h of heights) {
    const r = app.R_EARTH + h * 1e3, inc = 51.6 * DEG;
    const sums = { low: 0, moderate: 0, high: 0 };
    let n = 0;
    for (const node of [0, 90, 180, 270]) for (let k = 0; k < 72; k++) {
      const u = (k / 72) * 2 * Math.PI, om = node * DEG + theta;
      const x = r * (Math.cos(om) * Math.cos(u) - Math.sin(om) * Math.sin(u) * Math.cos(inc));
      const y = r * (Math.sin(om) * Math.cos(u) + Math.cos(om) * Math.sin(u) * Math.cos(inc));
      const z = r * Math.sin(u) * Math.sin(inc);
      for (const [lvl, i] of Object.entries(app.ECSS_LEVELS)) sums[lvl] += app.airDensity([x, y, z], utc, i);
      n++;
    }
    orbitAvg.push({ h, launchSphere: app.atmosphere(h * 1e3).rho, msis: Object.fromEntries(Object.entries(sums).map(([k, s]) => [k, s / n])) });
  }
  save('density.json', { date: new Date(ms).toISOString(), levels: app.ECSS_LEVELS, rows, orbitAvg });
}

// ---------------------------------------------------------------- 4j engines
{
  const seen = new Map();
  const walk = (o, where) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach((x) => walk(x, where)); return; }
    if (typeof o.thrustVac === 'number' && typeof o.name === 'string' && typeof o.thrustSL === 'number') {
      const k = JSON.stringify([o.name, o.thrustSL, o.thrustVac, o.vacuumOnly ?? false, o.minThrottle ?? null, o.solid ?? false]);
      if (!seen.has(k)) seen.set(k, { spec: o, where: new Set() });
      seen.get(k).where.add(where);
    }
    for (const x of Object.values(o)) if (x && typeof x === 'object') walk(x, where);
  };
  for (const veh of app.VEHICLES) walk(veh, veh.id);
  for (const p of app.ENGINE_PARTS) walk(p, `part:${p.id}`);
  const P0 = app.P0;
  const rows = [...seen.values()].map(({ spec: e, where }) => {
    const lmin = e.minThrottle ?? 1;
    const row = {
      name: e.name, where: [...where], thrustSL: e.thrustSL, thrustVac: e.thrustVac, ispSL: e.ispSL, ispVac: e.ispVac,
      minThrottle: e.minThrottle ?? null, vacuumOnly: !!e.vacuumOnly, solid: !!e.solid,
      today: { sl1: app.engineThrust(e, P0), slMin: app.engineThrust(e, P0) * lmin, vac1: app.engineThrust(e, 0), vacMin: app.engineThrust(e, 0) * lmin },
    };
    if (parked) {
      const m = parked.nozzleModel(e);
      row.parked = {
        sl1: parked.engineThrustAt(e, P0, 1), slMin: parked.engineThrustAt(e, P0, lmin), vac1: parked.engineThrustAt(e, 0, 1), vacMin: parked.engineThrustAt(e, 0, lmin),
        exitArea: m.exitArea, expansionRatio: m.expansionRatio, gamma: m.gamma, chamberPressure: m.chamberPressure, exitPressure: m.exitPressure,
        exitMach: m.exitMach, wallFactor: m.wallFactor, basis: m.basis, record: parked.NOZZLES[e.name] ?? null,
      };
    }
    return row;
  });
  save('engines.json', { P0, parked: !!parked, gammaByFamily: parked?.NOZZLE_GAMMA ?? null, rows });
}
