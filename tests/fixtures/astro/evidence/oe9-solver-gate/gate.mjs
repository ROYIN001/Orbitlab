const S = await import(process.env.GATE);
const D = 180 / Math.PI;
const epochs = [['2025-01-01, eop zero', { a: 2460676.5, b: 0 }, () => ({ dut1: 0, xp: 0, yp: 0 })], ['2027-06-15, eop dut1 -0.2 s, pole 1.2e-6 and 2.0e-6 rad', { a: 2461571.5, b: 0 }, () => ({ dut1: -0.2, xp: 1.2e-6, yp: 2.0e-6 })], ['2030-03-20 12:00, eop dut1 0.35 s, pole -0.8e-6 and 1.5e-6 rad', { a: 2462580.5, b: 0.5 }, () => ({ dut1: 0.35, xp: -0.8e-6, yp: 1.5e-6 })]];
const cycles = [['175 in 12 (Sentinel-1)', 175, 12, { sso: true }], ['431 in 30', 431, 30, { sso: true }], ['233 in 16 (Landsat)', 233, 16, { sso: true }], ['59 in 4', 59, 4, { sso: true }], ['14 in 1, 98.7 deg not sun-synchronous', 14, 1, { sso: false, i: 98.7 / D }], ['44 in 3, 45 deg', 44, 3, { sso: false, i: 45 / D }], ['127 in 9, 70 deg', 127, 9, { sso: false, i: 70 / D }], ['31 in 2, 97 deg (sso-like height, set i)', 31, 2, { sso: false, i: 97 / D }]];
let worst = { m16: 0, mlong: 0, node: 0, fails: 0 };
for (const [en, epoch, eop] of epochs) for (const shape of ['frozen', 'circular']) for (const [name, revs, days, tg] of cycles) {
  if (shape === 'circular' && days > 16 && en !== epochs[0][0]) continue;
  const t0 = performance.now(), r = S.repeatOrbit(revs, days, tg, { shape, epoch, eop }), ms = performance.now() - t0;
  if (!r) { console.log(`${en} | ${shape} | ${name}: NULL`); worst.fails++; continue; }
  const j = S.judge(r, revs, days, epoch, eop), m = Math.abs(j.missKm), bound = days <= 16 ? 0.05 : 0.2;
  const node = tg.sso ? Math.abs(j.nodeOfDate / S.SUN_RATE - 1) * 1e6 : 0;
  const ok = m <= bound && node <= 10 && r.runs >= 2 && r.runs <= 6;
  if (!ok) worst.fails++;
  if (days <= 16) worst.m16 = Math.max(worst.m16, m); else worst.mlong = Math.max(worst.mlong, m);
  worst.node = Math.max(worst.node, node); if (tg.sso) worst.mean = Math.max(worst.mean ?? 0, Math.abs(j.nodeMean / S.SUN_RATE - 1) * 1e6);
  console.log(`${en} | ${shape} | ${name}: a ${(r.a / 1000).toFixed(4)} km i ${(r.i * D).toFixed(5)} e ${r.e.toExponential(3)} runs ${r.runs} ${ms.toFixed(0)} ms | miss ${j.missKm.toFixed(4)} km (bound ${bound})${tg.sso ? ` node of date ${node.toFixed(2)} ppm, mean equator ${((j.nodeMean / S.SUN_RATE - 1) * 1e6).toFixed(2)} ppm` : ''} ${ok ? 'ok' : 'FAIL'}`);
}
console.log('WORST', JSON.stringify(worst));
