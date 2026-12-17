// OE-8 Task 2 pre-check: the observation models of the draft text, coded once in doubles (this session's coding).
// observation(kind, sat, site, field) -> { value, partials (rows x 6, row-major, against the satellite's r and v at
// reception), delay (one-way, down leg, s) }.  GCRF, metres, seconds, radians.
export const C = 299792458;
export let GRADIENT = 1; export const setGradient = (x) => { GRADIENT = x; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a) => Math.hypot(a[0], a[1], a[2]);
export function gravity(r, { gm, j2, radius }) {
  const R = norm(r), central = -gm / R ** 3, k = 1.5 * j2 * gm * radius * radius / R ** 5, zeta = 5 * r[2] * r[2] / (R * R);
  return [central * r[0] - k * r[0] * (1 - zeta), central * r[1] - k * r[1] * (1 - zeta), central * r[2] - k * r[2] * (3 - zeta)];
}
// the leg: solve c tau = |r_e(tau0 + tau) - P(tau)| by iteration; emitter shifted by its own Taylor
function solveDown(r, v, g, R) {
  let tau = 0, d;
  for (let i = 0; i < 12; i++) {
    d = sub(add(add(r, mul(v, -tau)), mul(g, 0.5 * tau * tau)), R);
    const t2 = norm(d) / C;
    if (t2 === tau) break;
    tau = t2;
  }
  d = sub(add(add(r, mul(v, -tau)), mul(g, 0.5 * tau * tau)), R);
  return { tau, d };
}
function solveUp(re, R, V, A, td) {
  let tu = 0, d, Rt;
  for (let i = 0; i < 12; i++) {
    const D = td + tu; Rt = add(add(R, mul(V, -D)), mul(A, 0.5 * D * D)); d = sub(re, Rt);
    const t2 = norm(d) / C;
    if (t2 === tu) break;
    tu = t2;
  }
  const D = td + tu; Rt = add(add(R, mul(V, -D)), mul(A, 0.5 * D * D)); d = sub(re, Rt);
  return { tau: tu, d, Vt: sub(V, mul(A, D)) };
}
const proj = (u, x, len) => mul(sub(x, mul(u, dot(u, x))), 1 / len); // (I - u u^T) x / len
export function observation(kind, sat, site, field) {
  const r = sat.r, v = sat.v, g = gravity(r, field);
  const { tau, d } = solveDown(r, v, g, site.r);
  const re = add(d, site.r), ve = sub(v, mul(g, tau));
  const L = norm(d), u = mul(d, 1 / L);
  const rows = [];
  // partial of tau_d, d and w along a unit change of each of the six
  const den = C + dot(u, ve);
  // G dr: the gradient of the central term only (GRADIENT=0 holds g fixed)
  const R3 = Math.hypot(...r) ** 3, rh = mul(r, 1 / Math.hypot(...r));
  const G = (x) => GRADIENT ? mul(sub(x, mul(rh, 3 * dot(rh, x))), -field.gm / R3) : [0, 0, 0];
  const legDown = (dr, dv) => {
    const Gr = G(dr);
    const drE = add(sub(dr, mul(dv, tau)), mul(Gr, 0.5 * tau * tau)), dvE = sub(dv, mul(Gr, tau));
    const dt = dot(u, drE) / den;
    const dd = sub(drE, mul(ve, dt));
    return { dt, dd, dw: sub(dvE, mul(g, dt)) };
  };
  const basis = (j) => { const e = [0, 0, 0, 0, 0, 0]; e[j] = 1; return [e.slice(0, 3), e.slice(3)]; };
  const w = sub(ve, site.v);
  if (kind === 'azel') {
    const E = dot(d, site.east), N = dot(d, site.north), U = dot(d, site.up), H = Math.hypot(E, N);
    let az = Math.atan2(E, N); if (az < 0) az += 2 * Math.PI; if (az >= 2 * Math.PI) az = 0;
    const el = Math.atan2(U, H);
    const pa = [], pe = [];
    for (let j = 0; j < 6; j++) {
      const { dd } = legDown(...basis(j));
      const dE = dot(dd, site.east), dN = dot(dd, site.north), dU = dot(dd, site.up), dH = (E * dE + N * dN) / H;
      pa.push((N * dE - E * dN) / (H * H)); pe.push((H * dU - U * dH) / (H * H + U * U));
    }
    return { value: [az, el], partials: [...pa, ...pe], delay: tau };
  }
  const rate1 = dot(u, w);
  if (kind === 'range' || kind === 'rate') {
    const p = [];
    for (let j = 0; j < 6; j++) {
      const { dt, dd, dw } = legDown(...basis(j));
      p.push(kind === 'range' ? C * dt : dot(u, dw) + dot(w, proj(u, dd, L)));
    }
    return { value: [kind === 'range' ? L : rate1], partials: p, delay: tau };
  }
  // two-way
  const up = solveUp(re, site.r, site.v, site.a, tau);
  const Lu = norm(up.d), uu = mul(up.d, 1 / Lu), wu = sub(ve, up.Vt);
  const denU = C - dot(uu, up.Vt);
  const p = [];
  for (let j = 0; j < 6; j++) {
    const { dt, dd, dw } = legDown(...basis(j));
    const dtu = (dot(uu, dd) + dot(uu, up.Vt) * dt) / denU;
    const ddu = add(dd, mul(up.Vt, dt + dtu));
    const dwu = add(dw, mul(site.a, dt + dtu));
    p.push(kind === 'range2' ? C * (dt + dtu) / 2 : (dot(u, dw) + dot(w, proj(u, dd, L)) + dot(uu, dwu) + dot(wu, proj(uu, ddu, Lu))) / 2);
  }
  return { value: [kind === 'range2' ? (L + Lu) / 2 : (rate1 + dot(uu, wu)) / 2], partials: p, delay: tau };
}
