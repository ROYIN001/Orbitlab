// Fresh reader's throwaway scatterOf and historyOf, written from section 8's text alone.
import { satrecFrom, sgp4, propagateTo, rswBasis } from './app.mjs';

const nans = (n) => new Array(n).fill(NaN);
const nanScatter = (count) => ({
  count, differences: Array.from({ length: count }, () => nans(6)), mean: nans(6), covariance: nans(36), sigmas: nans(6),
  aboutZero: nans(36), zeroSigmas: nans(6), size: NaN,
});
const flat = (s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z];

export function scatterOf(carried, newest) {
  const n = carried.length;
  const x0 = flat(newest);
  if (!x0.every(Number.isFinite) || !carried.every((c) => flat(c).every(Number.isFinite))) return nanScatter(n);
  const b = rswBasis(newest);
  const A = [b.r.x, b.r.y, b.r.z, b.s.x, b.s.y, b.s.z, b.w.x, b.w.y, b.w.z];
  if (!A.every(Number.isFinite)) return nanScatter(n);
  if (n === 0) return nanScatter(0);
  const differences = carried.map((c) => {
    const x = flat(c), d = new Array(6);
    for (let h = 0; h < 6; h += 3) {
      const a = x[h] - x0[h], bb = x[h + 1] - x0[h + 1], cc = x[h + 2] - x0[h + 2];
      for (let i = 0; i < 3; i++) d[h + i] = A[3 * i] * a + A[3 * i + 1] * bb + A[3 * i + 2] * cc;
    }
    return d;
  });
  const mean = [0, 1, 2, 3, 4, 5].map((i) => differences.reduce((s, d) => s + d[i], 0) / n);
  const covariance = nans(36), aboutZero = nans(36);
  for (let i = 0; i < 6; i++) {
    for (let j = i; j < 6; j++) {
      let z = 0, c = 0;
      for (const d of differences) { z += d[i] * d[j]; c += (d[i] - mean[i]) * (d[j] - mean[j]); }
      aboutZero[6 * i + j] = aboutZero[6 * j + i] = z / n;
      if (n > 1) covariance[6 * i + j] = covariance[6 * j + i] = c / (n - 1);
    }
  }
  let longest = 0;
  for (const d of differences) longest = Math.max(longest, Math.hypot(d[0], d[1], d[2]));
  const out = {
    count: n, differences, mean, covariance, sigmas: [0, 1, 2, 3, 4, 5].map((i) => Math.sqrt(covariance[7 * i])),
    aboutZero, zeroSigmas: [0, 1, 2, 3, 4, 5].map((i) => Math.sqrt(aboutZero[7 * i])), size: longest / Math.hypot(x0[0], x0[1], x0[2]),
  };
  const all = [...differences.flat(), ...mean, ...aboutZero, ...out.zeroSigmas, out.size, ...(n > 1 ? [...covariance, ...out.sigmas] : [])];
  return all.every(Number.isFinite) ? out : nanScatter(n);
}

/** Days from set a to set b, from the two parts. */
const days = (a, b) => (b.jdEpoch - a.jdEpoch) + (b.jdEpochFrac - a.jdEpochFrac);
const finiteEpoch = (s) => Number.isFinite(s.jdEpoch) && Number.isFinite(s.jdEpochFrac);
const rank = (s) => (Number.isFinite(s.elnum) ? s.elnum : -Infinity);

/** `time`: 'parts' (the text's), 'double' (propagateTo with the sum of the newest's parts, the newest too), 'mixed' (newest at 0, the others by propagateTo). */
export function historyOf(sets, options = {}, time = 'parts', trace = null) {
  const refusal = (newest) => ({ newest, state: null, used: [], ages: [], left: [], scatter: scatterOf([], { r: { x: 1, y: 0, z: 0 }, v: { x: 0, y: 1, z: 0 } }) });
  const w = options.windowDays;
  if (w !== undefined && !(w > 0)) return refusal(-1);
  let newest = -1;
  sets.forEach((s, i) => {
    if (!finiteEpoch(s)) return;
    if (newest < 0) { newest = i; return; }
    const d = days(sets[newest], s);
    if (d > 0 || (d === 0 && rank(s) >= rank(sets[newest]))) newest = i;
  });
  if (newest < 0) return refusal(-1);
  const N = sets[newest];
  const jdOne = N.jdEpoch + N.jdEpochFrac;
  const stateOf = (set, minutes, viaDouble) => {
    const rec = satrecFrom(set, options.sgp4);
    let error, r, v;
    if (viaDouble) { const t = propagateTo(rec, jdOne); error = t.error; r = t.r; v = t.v; }
    else { const rk = [0, 0, 0], vk = [0, 0, 0]; error = sgp4(rec, minutes, rk, vk); r = rk.map((x) => x * 1e3); v = vk.map((x) => x * 1e3); }
    if (trace) trace.push({ satnum: set.satnum, elnum: set.elnum, minutes, error, r, v });
    if (error !== 0 || ![...r, ...v].every(Number.isFinite)) return null;
    return { r: { x: r[0], y: r[1], z: r[2] }, v: { x: v[0], y: v[1], z: v[2] } };
  };
  const state = stateOf(N, 0, time === 'double');
  if (!state) return refusal(newest);
  const left = [], kept = [];
  sets.forEach((s, i) => {
    if (i === newest) return;
    const why = (() => {
      if (s.satnum !== N.satnum) return 'object';
      if (!finiteEpoch(s)) return 'epoch';
      const age = days(s, N);
      if (age === 0) return 'epoch';
      // another set of the same object and the same epoch that counts in its place
      const beaten = sets.some((o, j) => j !== i && j !== newest && o.satnum === N.satnum && finiteEpoch(o) && days(s, o) === 0
        && (rank(o) > rank(s) || (rank(o) === rank(s) && j > i)));
      if (beaten) return 'epoch';
      if (w !== undefined && age > w) return 'window';
      const st = stateOf(s, age * 1440, time !== 'parts');
      if (!st) return 'sgp4';
      kept.push({ index: i, age, state: st });
      return null;
    })();
    if (why) left.push({ index: i, why });
  });
  kept.sort((a, b) => b.age - a.age);
  return { newest, state, used: kept.map((k) => k.index), ages: kept.map((k) => k.age), left, scatter: scatterOf(kept.map((k) => k.state), state), states: kept.map((k) => k.state) };
}
