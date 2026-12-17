// The review round's hand-made cases for the two rounding rules, run on the module's bundle (mod5.mjs).
import { carryCovariance, curveOf } from './mod5.mjs';
const to = { r: { x: 7e6, y: 0, z: 0 }, v: { x: 0, y: 7500, z: 0 } };
const I = () => { const a = new Array(36).fill(0); for (let i = 0; i < 6; i++) a[7 * i] = 1; return a; };
const P = (e) => { const a = new Array(36).fill(0); for (const [i, v] of e) a[i] = v; return a; };
const phiA = I(); phiA[3] = 1; const phiB = I(); phiB[18] = 1;
const rows = [['a', P([[3, -5e-13], [18, -5e-13], [7, 1]]), phiA], ['b', P([[3, -(2 ** -41)], [18, -(2 ** -41)], [7, 1]]), phiA], ['c', P([[3, -(2 ** -40)], [18, -(2 ** -40)], [7, 1]]), phiA],
  ['d', P([[3, -(2 ** -31)], [18, -(2 ** -31)], [7, 1], [28, 1e6]]), phiA], ['e', P([[3, -(2 ** -31)], [18, -(2 ** -31)], [7, 1e6], [28, 1]]), phiB], ['f', P([[3, -5e-13], [18, -5e-13], [28, 1]]), phiB], ['g', P([[0, 1e-13], [7, 1]]), I()]];
for (const [n, p0, phi] of rows) { const r = carryCovariance(p0, phi, to, undefined); console.log(n, 'C00', r.covariance[0], 'C33', r.covariance[21], 'C03', r.covariance[3], 'sigmas', r.sigmas.join(' ')); }
const at = { r: { x: 7e6, y: 0, z: 0 }, v: { x: 4500, y: 6000, z: 0 } }, gm = 3.986004415e14;
for (const x of [-1e-12, -1.1e-12]) { const k = curveOf(P([[1, x], [6, x], [14, 1]]), at, gm); console.log('curve', x, k.sigmas.join(' '), k.inward, k.size); }
