// timeViews of the stand-in: every output is the base's own function of the same arguments (so a test can use toBe),
// and what the nearest wrong compositions would leave. node timeviews.mjs > raw/timeviews.txt   (P3_OUT set, after build.mjs)
import { B, timeViews, mulberry32 } from './views.mjs';
const rnd = mulberry32(20261209);
let n = 0, same = 0, tdbUtc = 0, tdbTai = 0, wUtc = 0, wTai = 0, ttViaJd = 0, wTt = 0;
for (let i = 0; i < 2000; i++) {
  const utc = { a: Math.floor(2436934.5 + rnd() * 36525) + 0.5, b: rnd() };         // 1960 to 2060
  const dut1 = (rnd() - 0.5) * 1.8;
  const v = timeViews(utc, dut1);
  const tt = B.utcToTt(utc);
  n++;
  if (Object.is(v.ut1.a, B.utcToUt1(utc, dut1).a) && Object.is(v.ut1.b, B.utcToUt1(utc, dut1).b) && Object.is(v.tai.b, B.utcToTai(utc).b) && Object.is(v.tt.b, tt.b)
    && Object.is(v.taiMinusUtc, B.taiMinusUtc(utc)) && Object.is(v.tdbMinusTt, B.tdbMinusTt(tt)) && v.dut1 === dut1 && v.utc !== utc && v.utc.a === utc.a && v.utc.b === utc.b) same++;
  const a = B.tdbMinusTt(utc), t = B.tdbMinusTt(B.utcToTai(utc));
  if (a !== v.tdbMinusTt) tdbUtc++; if (t !== v.tdbMinusTt) tdbTai++;
  wUtc = Math.max(wUtc, Math.abs(a - v.tdbMinusTt)); wTai = Math.max(wTai, Math.abs(t - v.tdbMinusTt));
  // TT formed from one number (a + b) instead of part by part
  const one = B.jd2(utc.a + utc.b + (B.taiMinusUtc(utc) + 32.184) / 86400);
  const d = Math.abs(((one.a - tt.a) + (one.b - tt.b)) * 86400);
  if (d > 0) ttViaJd++; wTt = Math.max(wTt, d);
}
console.log(`node ${process.version}; 2,000 instants 1960 to 2060 and dut1 in (-0.9, 0.9) s, mulberry32 seeded 20261209`);
console.log(`every output identical (Object.is) to the base's own function of the same arguments, utc a fresh copy: ${same} of ${n}`);
console.log(`tdbMinusTt taken at UTC instead of TT: differs in ${tdbUtc} of ${n}, by up to ${wUtc.toExponential(2)} s; at TAI: differs in ${tdbTai}, by up to ${wTai.toExponential(2)} s`);
console.log(`TT formed through one number (a + b): differs in ${ttViaJd} of ${n}, by up to ${wTt.toExponential(2)} s`);
