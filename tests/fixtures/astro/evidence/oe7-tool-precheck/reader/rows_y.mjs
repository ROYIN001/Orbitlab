import { readFileSync } from 'node:fs';
import { typedFirst, uOf } from './typed.mjs';
import { carryCovariance, EGM2008_20 } from './engines.mjs';
const file = process.argv[2] ?? 'ref-50.json';
const fx = JSON.parse(readFileSync(new URL(file, import.meta.url)));
const st = (s) => ({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } });
console.log('j2 stored === -sqrt5*c[3]:', Object.is(fx.field.j2, -Math.sqrt(5) * EGM2008_20.c[3]), fx.field.j2, 'gm', fx.field.gm === EGM2008_20.gm, 'radius', fx.field.radius === EGM2008_20.radius);
const full = (tri) => { const m = new Array(36); let k = 0; for (let i = 0; i < 6; i++) for (let j = i; j < 6; j++) { m[6*i+j] = tri[k]; m[6*j+i] = tri[k++]; } return m; };
const kindOf = (t) => t[0] === 0.001 ? 'long-thin' : t[0] === 10000 ? 'wide-short' : 'ordinary';
// Y1, Y2
const y1 = {}, y1where = {}; let y2diag = 0, y2off = 0, sym = true, neg = false;
for (const c of fx.cases) {
  const field = { ...fx.field, j2: c.oblate ? fx.field.j2 : 0 };
  const p = typedFirst(c.typed.slice(0, 3), c.typed[3], st(c.state), field), ref = full(c.covariance);
  let m = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const d = p[6*i+j] - ref[6*i+j], den = Math.sqrt(ref[7*i] * ref[7*j]);
    const e = d === 0 ? 0 : Math.abs(d) / den; if (e > m) m = e;
    if (!Object.is(p[6*i+j], p[6*j+i])) sym = false;
  }
  const k = kindOf(c.typed); if (!(m <= (y1[k] ?? 0))) { y1[k] = m; y1where[k] = `${c.orbit} ${c.anomaly} ${c.typed} oblate=${c.oblate}`; }
  for (let i = 0; i < 3; i++) {
    if (p[7*i] < 0) neg = true;
    y2diag = Math.max(y2diag, Math.abs(Math.sqrt(p[7*i]) / c.typed[i] - 1));
    for (let j = i + 1; j < 3; j++) y2off = Math.max(y2off, Math.abs(p[6*i+j]) / (c.typed[i] * c.typed[j]));
  }
  for (let i = 3; i < 6; i++) if (p[7*i] < 0) neg = true;
}
console.log('Y1 entry measure by kind:', y1, y1where);
console.log('Y2 diag sigma measure', y2diag, 'off-diag over two sigmas', y2off, 'symmetric Object.is', sym, 'negative diagonal', neg);
// Y3, Y4
const ordinary = [[107,308,169,1500],[107,308,169,0],[30,2000,50,300],[100,10000,100,1],[500,200,50,100],[154,308,10,5]];
const closedOf = (typed, start, t, gm) => {
  const { r, v } = start; const R = Math.hypot(r.x, r.y, r.z), V = Math.hypot(v.x, v.y, v.z);
  const vr = (r.x*v.x + r.y*v.y + r.z*v.z) / R; const h = Math.hypot(r.y*v.z - r.z*v.y, r.z*v.x - r.x*v.z, r.x*v.y - r.y*v.x); const vs = h / R;
  const a = 1 / (2 / R - V*V / gm), n = Math.sqrt(gm / a**3), D = typed[3] * t / 86400;
  return [Math.sqrt(typed[0]**2 + (D * vr / (n * a))**2), Math.sqrt(typed[1]**2 + (D * vs / (n * a))**2), typed[2]];
};
const run = (typedList) => { const worst = {}; for (const f of fx.flights) for (const typed of typedList) {
  const start = st(f.start), end = st(f.end), field = { ...fx.field, j2: 0 };
  const c = carryCovariance(typedFirst(typed.slice(0,3), typed[3], start, field), f.matrix, end, start);
  const closed = closedOf(typed, start, f.seconds, fx.field.gm);
  for (let i = 0; i < 3; i++) { const m = Math.abs(c.sigmas[i] / closed[i] - 1); const k = String(typed);
    if (!(m <= (worst[k]?.m ?? -1))) worst[k] = { m, where: `${f.orbit} ${f.anomaly} k=${f.revolutions} sigma ${i}` }; } }
  return worst; };
console.log('Y3 (carryCovariance of main, matrix rounded to doubles) sigma measure by typed:'); console.log(run(ordinary));
console.log('Y4:', run([[10000,1,10000,0]]));
console.log('(long thin, not a row):', run([[0.001,100000,0.001,10000]]));
// Y7
for (const typed of [[107,308,169,1500],[100,10000,100,1]]) for (const orbit of ['low-0.001','low-0.02','low-0.1']) {
  let worstV = 0, posSame = true, posWorst = 0;
  for (const c of fx.cases.filter((c) => c.orbit === orbit && c.oblate && String(c.typed) === String(typed))) {
    const a = typedFirst(typed.slice(0,3), typed[3], st(c.state), fx.field), b = typedFirst(typed.slice(0,3), typed[3], st(c.state), { ...fx.field, j2: 0 });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const e = Math.abs(a[6*i+j] - b[6*i+j]) / Math.sqrt(a[7*i] * a[7*j]);
      if (i >= 3 || j >= 3) { if (i >= 3 && j >= 3) worstV = Math.max(worstV, e); } else { posWorst = Math.max(posWorst, e || 0); if (!Object.is(a[6*i+j], b[6*i+j])) posSame = false; } }
  }
  console.log('Y7', orbit, String(typed), 'velocity block worst', worstV.toExponential(2), 'position block bit for bit', posSame);
}
