import fs from 'node:fs';
import { observation, setGradient } from './obs.mjs';
setGradient(Number(process.env.GRAD ?? 1));
const D = JSON.parse(fs.readFileSync('cases.json')), X = JSON.parse(fs.readFileSync('exact.json'));
const worst = {}; const note = (k, v, where) => { if (!(k in worst) || v > worst[k].v) worst[k] = { v, where }; };
const blockErr = (p, q, rows) => { // per row, per block (r, v): max |p - q| over the norm of q's block
  let m = [0, 0];
  for (let i = 0; i < rows; i++) for (let b = 0; b < 2; b++) {
    let n = 0, e = 0;
    for (let j = 0; j < 3; j++) { const k = 6 * i + 3 * b + j; n += q[k] * q[k]; e = Math.max(e, Math.abs(p[k] - q[k])); }
    m[b] = Math.max(m[b], e / Math.sqrt(n));
  }
  return m;
};
const map = { azel: 'azel', range: 'range', rate: 'rate', range2: 'range2', rate2: 'rate2' };
D.cases.forEach((c, i) => {
  const s = c.site_, x = X[i], where = `${c.site} ${c.orbit} el ${c.el.toFixed(1)}`;
  for (const kind of Object.keys(map)) {
    const got = observation(kind, c.sat, s, D.field), ex = x[kind];
    got.value.forEach((v, k) => {
      let d = Math.abs(v - Number(ex.value[k]));
      if (kind === 'azel' && k === 0) d = Math.min(d, Math.abs(d - 2 * Math.PI));
      const unit = kind === 'azel' ? (k ? 'el' : 'az') : kind;
      note(`value ${unit} abs`, d, where);
      if (kind.startsWith('range')) note(`value ${kind} rel`, d / Number(ex.value[k]), where);
      if (kind === 'azel' && k === 0) note('value az on the sky (abs x cos el)', d * Math.cos(c.el * Math.PI / 180), where);
    });
    const dg = ex.diff_gfixed.map(Number), df = ex.diff_full.map(Number), rows = got.value.length;
    const [er, ev] = blockErr(got.partials, dg, rows);
    const bucket = kind === 'azel' && c.el > 85 ? 'azel near zenith' : kind;
    note(`partials ${bucket} vs 40-digit differences (g held), r block`, er, where);
    const dt_ = ex.diff_text.map(Number); const [tr_, tv_] = blockErr(got.partials, dt_, rows); note(`partials ${bucket} vs 40-digit differences of the text's function (central term moving, J2 held), r block`, tr_, where); note(`partials ${bucket} vs 40-digit differences of the text's function, v block`, tv_, where);
    const [qr, qv] = blockErr(got.partials, df, rows); note(`partials ${kind} vs 40-digit differences (g moving), r block`, qr, where); note(`partials ${kind} vs 40-digit differences (g moving), v block`, qv, where);
    note(`partials ${bucket} vs 40-digit differences (g held), v block`, ev, where);
    const [fr, fv] = blockErr(dg, df, rows);
    note(`g held against g moving, ${kind}, r block`, fr, where); note(`g held against g moving, ${kind}, v block`, fv, where);
    note(`delay s`, got.delay, where); note('delay rel', Math.abs(got.delay / Number(ex.tau) - 1), where);
  }
  note('shift by Taylor 2 against the flight over tau, position m', Number(x.shift1[0]), where);
  note('shift, velocity m/s', Number(x.shift1[1]), where);
  note('shift over 2 tau, position m', Number(x.shift2[0]), where);
  note('shift over 2 tau, velocity m/s', Number(x.shift2[1]), where);
});
for (const k of Object.keys(worst).sort()) console.log(`${k}: ${worst[k].v.toExponential(2)} (${worst[k].where})`);
