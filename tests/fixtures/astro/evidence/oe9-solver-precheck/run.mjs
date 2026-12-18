// OE-9 step 1 pre-check: the stand-in of the plan's §8 against the test's own judge. node run.mjs (after bundling; see README)
const S = await import(process.env.OE9_STANDIN);
const D = 180 / Math.PI, f3 = (x) => x.toFixed(3);
console.log('# S3, S4, S5, S8: repeat answers, judged over the cycle (Earth-fixed longitude of crossing N+1 less crossing 1; node of date)');
const cases = [['233 in 16, sun-synchronous', 233, 16, { sso: true }], ['143 in 10, sun-synchronous', 143, 10, { sso: true }], ['43 in 3, sun-synchronous', 43, 3, { sso: true }], ['16 in 1, sun-synchronous', 16, 1, { sso: true }], ['13 in 1, sun-synchronous', 13, 1, { sso: true }],
  ['15 in 1, 51.6 deg', 15, 1, { sso: false, i: 51.6 / D }], ['29 in 2, 66 deg', 29, 2, { sso: false, i: 66 / D }], ['15 in 1, 30 deg', 15, 1, { sso: false, i: 30 / D }], ['14 in 1, 60 deg', 14, 1, { sso: false, i: 60 / D }], ['1387 in 91, 92 deg', 1387, 91, { sso: false, i: 92 / D }]];
for (const shape of ['frozen', 'circular']) for (const [name, revs, days, tg] of cases) {
  if (shape === 'circular' && days > 16) continue;
  const t0 = performance.now(), r = S.repeatOrbit(revs, days, tg, { shape }), ms = performance.now() - t0;
  if (!r) { console.log(`${shape}, ${name}: null`); continue; }
  const j = S.judge(r, revs, days);
  console.log(`${shape}, ${name}: a ${(r.a / 1000).toFixed(4)} km, e ${r.e.toExponential(3)}, argp ${(r.argp * D).toFixed(0)}, i ${(r.i * D).toFixed(5)} deg; runs ${r.runs}, span ${r.span / 86400} d, ${ms.toFixed(0)} ms; own miss ${(r.miss / 1000).toFixed(4)} km, P less D/N ${(r.nodalPeriod - 86400 * days / revs).toExponential(1)} s${shape === 'frozen' ? `, e less frozenEccentricity at the answer ${(r.e - S.frozenEccentricity(r.a, r.i).e).toExponential(1)}` : ''} | judge: miss ${f3(j.missKm)} km${tg.sso ? `, node of date ${((j.nodeOfDate / S.SUN_RATE - 1) * 1e6).toFixed(2)} ppm of the Sun's` : ''}`);
}
console.log('# today\'s repeatOrbit, judged the same way, flown at its own inclination');
for (const [revs, days] of [[233, 16], [143, 10]]) { const t = S.todayRepeat(revs, days, true);
  for (const [lab, e, w] of [['circular', 0, 0], ['e 0.001, perigee at 90 deg', 0.001, Math.PI / 2]]) { const j = S.judge({ a: t.a, e, i: t.i, argp: w }, revs, days);
    console.log(`today ${revs} in ${days}, ${lab}: a ${(t.a / 1000).toFixed(4)} km, i ${(t.i * D).toFixed(4)}; miss ${j.missKm.toFixed(2)} km, node of date ${((j.nodeOfDate / S.SUN_RATE - 1) * 100).toFixed(3)} %`); } }
console.log('# S2: the closed sun-synchronous inclination at the frozen eccentricity, node of date over 30 days');
for (const alt of [300, 500, 705, 800, 1000, 1500, 3000, 5000]) {
  const a = 6378137 + alt * 1e3, f = S.frozenEccentricity(a, S.sunSyncInclination(a, 0, 0).i), s = S.sunSyncInclination(a, f.e, f.argp), t = S.todaySso(a, 0);
  const j = S.judge({ a, e: f.e, i: s.i, argp: f.argp }, 1, 30), jt = S.judge({ a, e: f.e, i: t, argp: f.argp }, 1, 30);
  console.log(`${alt} km: closed ${(s.i * D).toFixed(4)} deg (node ${((j.nodeOfDate / S.SUN_RATE - 1) * 1e6).toFixed(1)} ppm), today ${(t * D).toFixed(4)} deg (node ${((jt.nodeOfDate / S.SUN_RATE - 1) * 100).toFixed(3)} %)`);
}
console.log('# S8: nulls');
const N = (lab, v) => console.log(`${lab}: ${v === null ? 'null' : 'NOT null'}`);
N('sunSyncInclination at 6,000 km height', S.sunSyncInclination(6378137 + 6000e3, 0, 0));
N('sunSyncInclination at 100 km', S.sunSyncInclination(6378137 + 100e3, 0, 0));
N('sunSyncInclination e 0.05', S.sunSyncInclination(7e6, 0.05, 0));
N('sunSyncInclination a NaN', S.sunSyncInclination(NaN, 0, 0));
N('repeatOrbit 14 in 1 at 63.43 deg, frozen (no frozen orbit near the critical inclination)', S.repeatOrbit(14, 1, { sso: false, i: 63.43 / D }));
N('repeatOrbit 17 in 1 sso (the perigee test of sunSyncInclination)', S.repeatOrbit(17, 1, { sso: true }));
N('repeatOrbit 17 in 1 at 50 deg, frozen (below 150 km)', S.repeatOrbit(17, 1, { sso: false, i: 50 / D }));
N('repeatOrbit 17 in 1 at 50 deg, circular (below 150 km)', S.repeatOrbit(17, 1, { sso: false, i: 50 / D }, { shape: 'circular' }));
N('repeatOrbit 6 in 1 at 50 deg (above 5,000 km)', S.repeatOrbit(6, 1, { sso: false, i: 50 / D }));
N('repeatOrbit 6 in 1 sso (no sun-synchronous inclination at that size)', S.repeatOrbit(6, 1, { sso: true }));
N('repeatOrbit 15.5 in 1', S.repeatOrbit(15.5, 1, { sso: true }));
N('repeatOrbit 15 in 0', S.repeatOrbit(15, 0, { sso: true }));
N('repeatOrbit i 0.5 deg', S.repeatOrbit(15, 1, { sso: false, i: 0.5 / D }));
N('repeatOrbit shape other', S.repeatOrbit(15, 1, { sso: true }, { shape: 'oval' }));
console.log('# circular 14 in 1 at 63.43 deg:', JSON.stringify(S.repeatOrbit(14, 1, { sso: false, i: 63.43 / D }, { shape: 'circular' }) && 'answer'));
console.log('# frozen eccentricity at 705 km, 98.2 deg:', JSON.stringify(S.frozenEccentricity(7083137, 98.2 / D)));
