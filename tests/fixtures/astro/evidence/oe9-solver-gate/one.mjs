const S = await import(process.env.GATE);
const epoch = { a: 2462580.5, b: 0.5 }, eop = () => ({ dut1: 0.35, xp: -0.8e-6, yp: 1.5e-6 });
const t0 = performance.now(), r = S.repeatOrbit(431, 30, { sso: true }, { shape: 'circular', epoch, eop }), ms = performance.now() - t0;
const j = S.judge(r, 431, 30, epoch, eop);
console.log(`2030-03-20 12:00 | circular | 431 in 30: runs ${r.runs} ${ms.toFixed(0)} ms | miss ${j.missKm.toFixed(4)} km node of date ${((j.nodeOfDate / S.SUN_RATE - 1) * 1e6).toFixed(2)} ppm, mean equator ${((j.nodeMean / S.SUN_RATE - 1) * 1e6).toFixed(2)} ppm`);
