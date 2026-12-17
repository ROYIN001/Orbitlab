import { readFileSync } from 'node:fs';
import { typedFirst, uOf } from './typed.mjs';
const fx = JSON.parse(readFileSync(new URL('ref-50-extra.json', import.meta.url)));
const st = (s) => ({ r: { x: s[0], y: s[1], z: s[2] }, v: { x: s[3], y: s[4], z: s[5] } });
// Y7 per anomaly, two readings of "velocity block"
for (const typed of [[107,308,169,1500],[100,10000,100,1]]) for (const c of fx.cases.filter((c) => c.orbit === 'low-0.001' && c.oblate && String(c.typed) === String(typed))) {
  const a = typedFirst(typed.slice(0,3), typed[3], st(c.state), fx.field), b = typedFirst(typed.slice(0,3), typed[3], st(c.state), { ...fx.field, j2: 0 });
  let vv = 0, pv = 0, vvB = 0;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const e = Math.abs(a[6*i+j] - b[6*i+j]) / Math.sqrt(a[7*i] * a[7*j]); const eB = Math.abs(a[6*i+j] - b[6*i+j]) / Math.sqrt(b[7*i] * b[7*j]);
    if (i >= 3 && j >= 3) { vv = Math.max(vv, e); vvB = Math.max(vvB, eB); } else if (i >= 3 || j >= 3) pv = Math.max(pv, e); }
  console.log('Y7 low-0.001 nu', c.anomaly, String(typed), 'vel-vel (ref j2)', vv.toExponential(2), '(ref 0)', vvB.toExponential(2), 'pos-vel', pv.toExponential(2));
}
// Y5
const c0 = fx.cases.find((c) => c.orbit === 'low-0.001' && c.anomaly === 40 && c.oblate);
const S = c0.state, good = () => typedFirst([107,308,169], 1500, st(S), fx.field);
const g0 = good(); const allNaN = (p) => p.length === 36 && p.every(Number.isNaN);
const same = (a, b) => a.every((x, i) => Object.is(x, b[i]));
const bad = [];
for (const x of [NaN, Infinity, -Infinity, -1]) { for (let i = 0; i < 3; i++) { const s = [107,308,169]; s[i] = x; bad.push([`sigma[${i}]=${x}`, () => typedFirst(s, 1500, st(S), fx.field)]); } bad.push([`growth=${x}`, () => typedFirst([107,308,169], x, st(S), fx.field)]); }
bad.push(['len2', () => typedFirst([107,308], 1500, st(S), fx.field)], ['len4', () => typedFirst([107,308,169,1], 1500, st(S), fx.field)]);
for (const x of [NaN, Infinity, -Infinity]) for (let i = 0; i < 6; i++) { const s = S.slice(); s[i] = x; bad.push([`state[${i}]=${x}`, () => typedFirst([107,308,169], 1500, st(s), fx.field)]); }
bad.push(['v=2r', () => typedFirst([107,308,169], 1500, st([S[0],S[1],S[2],2*S[0],2*S[1],2*S[2]]), fx.field)]);
bad.push(['v*1.5', () => typedFirst([107,308,169], 1500, st([S[0],S[1],S[2],1.5*S[3],1.5*S[4],1.5*S[5]]), fx.field)]);
for (const x of [NaN, 0, -1, Infinity]) bad.push([`gm=${x}`, () => typedFirst([107,308,169], 1500, st(S), { ...fx.field, gm: x })]);
for (const x of [NaN, Infinity]) { bad.push([`j2=${x}`, () => typedFirst([107,308,169], 1500, st(S), { ...fx.field, j2: x })]); bad.push([`radius=${x}`, () => typedFirst([107,308,169], 1500, st(S), { ...fx.field, radius: x })]); }
bad.push(['state*1e200', () => typedFirst([107,308,169], 1500, st(S.map((x) => x * 1e200)), fx.field)]);
// extra probes the text does not list
const probes = [['j2=-Infinity', () => typedFirst([107,308,169], 1500, st(S), { ...fx.field, j2: -Infinity })], ['radius=-1', () => typedFirst([107,308,169], 1500, st(S), { ...fx.field, radius: -1 })], ['radius=0', () => typedFirst([107,308,169], 1500, st(S), { ...fx.field, radius: 0 })],
  ['v=2r but r x v by which guard?', () => { const s = st([S[0],S[1],S[2],2*S[0],2*S[1],2*S[2]]); const r = s.r, v = s.v; return [r.y*v.z-r.z*v.y, r.z*v.x-r.x*v.z, r.x*v.y-r.y*v.x]; }],
  ['v=1e-9 r (bound, rxv=0)', () => typedFirst([107,308,169], 1500, st([S[0],S[1],S[2],S[0]/1024,S[1]/1024,S[2]/1024]), fx.field)],
  ['gm=-0', () => typedFirst([107,308,169], 1500, st(S), { ...fx.field, gm: -0 })],
  ['sigma -0', () => typedFirst([-0,308,169], 1500, st(S), fx.field).slice(0, 8)],
  ['state*1e-200', () => typedFirst([107,308,169], 1500, st(S.map((x) => x * 1e-200)), fx.field).slice(0,3)],
  ['state*1e150 (finite squares overflow)', () => typedFirst([107,308,169], 1500, st(S.map((x) => x * 1e150)), fx.field).slice(0,3)],
  ['r=0', () => typedFirst([107,308,169], 1500, st([0,0,0,S[3],S[4],S[5]]), fx.field).slice(0,3)],
];
let fails = 0; for (const [name, f] of bad) { let p, threw = false; try { p = f(); } catch { threw = true; } const ok = !threw && allNaN(p) && same(good(), g0); if (!ok) { fails++; console.log('Y5 FAIL', name, threw, p?.slice(0, 4)); } }
console.log('Y5:', bad.length, 'bad calls,', fails, 'failures');
for (const [name, f] of probes) { try { console.log('probe', name, '->', f()); } catch (e) { console.log('probe', name, 'THREW', e.message); } }
// Y6
const z = typedFirst([0,0,0], 0, st(S), fx.field); console.log('Y6a all == 0:', z.every((x) => x == 0), 'any -0:', z.some((x) => Object.is(x, -0)));
const o = typedFirst([107,0,0], 0, st(S), fx.field); let rc = true; for (let k = 0; k < 6; k++) for (const i of [2, 5]) if (!(o[6*i+k] == 0 && o[6*k+i] == 0)) rc = false;
console.log('Y6b (0,0)/107^2-1:', o[0] / 107**2 - 1, 'rows/cols 2,5 zero:', rc, 'nonzero entries:', o.map((x, i) => x != 0 ? i : -1).filter((i) => i >= 0).join(','));
const w = typedFirst([0,0,0], 1500, st(S), fx.field), u = uOf(1500, st(S), fx.field.gm);
let pz = true; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!(w[6*i+j] == 0)) pz = false;
console.log('Y6c pos block zero:', pz, '(3,3)+(4,4) over u^2 - 1:', (w[21] + w[28]) / (u*u) - 1, 'u', u);
// Y8
const fr = (x) => Object.freeze(x); const sf = fr({ r: fr({ ...st(S).r }), v: fr({ ...st(S).v }) });
const a = typedFirst(fr([107,308,169]), 1500, sf, fr({ ...fx.field })); console.log('Y8 frozen same:', same(a, g0), 'fresh arrays:', a !== good() && good() !== good());
