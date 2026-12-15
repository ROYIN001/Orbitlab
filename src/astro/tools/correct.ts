/** Differential correction for a fixed-time transfer. A trial propagates the
 * entire arc and returns its residual in metres, or null for an invalid coast.
 * Three parameters for an initial impulse, six for two finite thrust arcs. */
type Trial = (velocity: number[]) => number[] | null;
const length = (x: number[]) => Math.hypot(...x);

/** Partial pivoting on [d(residual)/dv | -residual]. Central differences
 * include changes of the burn durations and the mass throughout the coast. */
function step(v: number[], residual: number[], at: Trial, dv: number) {
  const n = v.length, m = residual.map((r) => [...Array<number>(n), -r]);
  let scale = 0;
  for (let i = 0; i < n; i++) {
    const up = [...v], down = [...v];
    up[i] += dv; down[i] -= dv;
    const hi = at(up), lo = at(down);
    if (!hi || !lo) return null;
    for (let j = 0; j < n; j++) {
      m[j][i] = (hi[j] - lo[j]) / (2 * dv);
      scale = Math.max(scale, Math.abs(m[j][i]));
    }
  }
  for (let k = 0; k < n; k++) {
    for (let i = k + 1; i < n; i++)
      if (Math.abs(m[i][k]) > Math.abs(m[k][k])) [m[k], m[i]] = [m[i], m[k]];
    const pivot = m[k][k];
    if (!(Math.abs(pivot) > 1e-10 * scale)) return null;
    for (let j = k; j <= n; j++) m[k][j] /= pivot;
    for (let i = 0; i < n; i++) if (i !== k) {
      const multiplier = m[i][k];
      for (let j = k; j <= n; j++) m[i][j] -= multiplier * m[k][j];
    }
  }
  return m.map(row => row[n]);
}

/** Backtracking Newton iteration. A trust radius keeps two nearby Lambert
 * seeds in disjoint neighbourhoods. A stalled search is never a solution. */
export function correctTransfer(seed: number[], initial: number[], at: Trial, radius: number, dv: number) {
  if (![3, 6].includes(seed.length) || seed.length !== initial.length || !(dv > 0) || !(radius > 0)) return null;
  let v = seed, residual = initial;
  for (let i = 0; i <= 8; i++) {
    const miss = length(residual);
    if (miss <= 0.02) return { v, iterations: i };
    if (i === 8 || !Number.isFinite(miss)) break;
    const change = step(v, residual, at, dv);
    if (!change) break;
    let accepted = false;
    for (let k = 1; k >= 1 / 16; k /= 2) {
      const next = v.map((x, j) => x + k * change[j]);
      if (!(length(next.map((x, j) => x - seed[j])) < radius)) continue;
      const error = at(next);
      if (error && length(error) < miss * (1 - 0.05 * k)) {
        accepted = true;
        v = next;
        residual = error;
        break;
      }
    }
    if (!accepted) break;
  }
  return null;
}
