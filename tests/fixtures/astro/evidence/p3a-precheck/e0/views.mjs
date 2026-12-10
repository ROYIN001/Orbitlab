// E-0 pre-check: a stand-in for the draft interface's views, composed from the bundled base exactly as the
// interface text defines them. Reference-side scratch code. `wrong` switches the deliberately wrong variants:
//   'transposed'    every matrix used transposed (GCRF -> frame done with the frame -> GCRF matrix)
//   'no-bias'       EME2000 taken as GCRF
//   'no-omega'      the ITRF velocity without the term omega x r
//   'gmst2000'      TEME built with the Greenwich mean sidereal time of IAU 2000 (ERFA gmst00) in place of 1982's
//   'inv-copy-eme'  toGcrf('eme2000') a copy
//   'inv-no-omega'  toGcrf('itrf') without adding omega x r back
//   'inv-omega-itrf' toGcrf('itrf') taking omega x r with the ITRF position (after the pole) instead of the Earth-fixed of date
//   'inv-rate7'     toGcrf('itrf') with the rotation rate cut to 7 digits (7.292115e-5)
//   'rsw-along-v'   rswComponents with the along-track axis along the velocity
import path from 'node:path';
import { pathToFileURL } from 'node:url';
export const B = await import(pathToFileURL(path.join(path.resolve(process.env.P3_OUT), 'base.mjs')).href);
const { matVec, matT, matMul, gcrfToItrfState, itrfToGcrfState, geodeticFromEcef, rswBasis, EARTH_ROTATION_RATE } = B;

const nan3 = () => ({ x: NaN, y: NaN, z: NaN });
const nanState = () => ({ r: nan3(), v: nan3() });
const finiteState = (s) => [s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z].every(Number.isFinite);
const turn = (m, s) => ({ r: matVec(m, s.r), v: matVec(m, s.v) });

// ERFA era00 and gmst00 (for the wrong variant 'gmst2000' only), with UT1 for both arguments as gst00b does
const D2PI = 6.283185307179586476925287, DAS2R = 4.848136811095359935899141e-6;
const anp = (a) => { let w = a % D2PI; if (w < 0) w += D2PI; return w; };
function gmst2000(ut1) {
  const [d1, d2] = ut1.a < ut1.b ? [ut1.a, ut1.b] : [ut1.b, ut1.a];
  const tu = d1 + (d2 - 2451545.0);
  const era = anp(D2PI * ((d1 % 1.0) + (d2 % 1.0) + 0.7790572732640 + 0.00273781191135448 * tu));
  const t = ((ut1.a - 2451545.0) + ut1.b) / 36525;
  return anp(era + (0.014506 + (4612.15739966 + (1.39667721 + (-0.00009344 + 0.00001882 * t) * t) * t) * t) * DAS2R);
}
const r3 = (th) => { const c = Math.cos(th), s = Math.sin(th); return [c, s, 0, -s, c, 0, 0, 0, 1]; };

/** The frames of an instant; `wrong` 'gmst2000' rebuilds gcrfToTeme with the other sidereal time. */
export function frames(utc, eop, wrong = []) {
  const f = B.framesAt(utc, eop);
  if (wrong.includes('gmst2000')) {
    const temeToItrf = matMul(f.pole, r3(gmst2000(B.utcToUt1(utc, eop.dut1))));
    return { ...f, temeToItrf, gcrfToTeme: matMul(matT(temeToItrf), f.gcrfToItrf) };
  }
  return f;
}

export function fromGcrf(frame, s, f, wrong = []) {
  if (!finiteState(s)) return nanState();
  const T = wrong.includes('transposed') ? matT : (m) => m;
  switch (frame) {
    case 'gcrf': return { r: { ...s.r }, v: { ...s.v } };
    case 'eme2000': return wrong.includes('no-bias') ? { r: { ...s.r }, v: { ...s.v } } : turn(T(f.gcrfToEme2000), s);
    case 'teme': return turn(T(f.gcrfToTeme), s);
    case 'itrf': {
      if (wrong.includes('transposed')) {
        const w = EARTH_ROTATION_RATE, pefT = matT(f.gcrfToPef), poleT = matT(f.pole);
        const r = matVec(pefT, s.r), u = matVec(pefT, s.v);
        return { r: matVec(poleT, r), v: matVec(poleT, { x: u.x + w * r.y, y: u.y - w * r.x, z: u.z }) };
      }
      if (wrong.includes('no-omega')) return turn(f.gcrfToItrf, s);
      return gcrfToItrfState(f, s);
    }
    default: return nanState();
  }
}

export function toGcrf(frame, s, f, wrong = []) {
  if (!finiteState(s)) return nanState();
  switch (frame) {
    case 'gcrf': return { r: { ...s.r }, v: { ...s.v } };
    case 'eme2000': return wrong.includes('inv-copy-eme') ? { r: { ...s.r }, v: { ...s.v } } : turn(matT(f.gcrfToEme2000), s);
    case 'teme': return turn(matT(f.gcrfToTeme), s);
    case 'itrf': {
      if (wrong.includes('inv-no-omega')) return turn(matT(f.gcrfToItrf), s);
      if (wrong.includes('inv-omega-itrf') || wrong.includes('inv-rate7')) {
        const w = wrong.includes('inv-rate7') ? 7.292115e-5 : EARTH_ROTATION_RATE;
        const poleT = matT(f.pole), pefT = matT(f.gcrfToPef);
        const r = matVec(poleT, s.r), u = matVec(poleT, s.v);
        const q = wrong.includes('inv-omega-itrf') ? s.r : r;
        return { r: matVec(pefT, r), v: matVec(pefT, { x: u.x - w * q.y, y: u.y + w * q.x, z: u.z }) };
      }
      return itrfToGcrfState(f, s);
    }
    default: return nanState();
  }
}

export function stateViews(gcrf, f, wrong = []) {
  const itrf = fromGcrf('itrf', gcrf, f, wrong);
  return {
    gcrf: fromGcrf('gcrf', gcrf, f, wrong), eme2000: fromGcrf('eme2000', gcrf, f, wrong), teme: fromGcrf('teme', gcrf, f, wrong),
    itrf, geodetic: geodeticFromEcef(itrf.r),
  };
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export function rswComponents(reference, d, wrong = []) {
  const b = rswBasis(reference);
  if (wrong.includes('rsw-along-v')) {
    const n = Math.hypot(reference.v.x, reference.v.y, reference.v.z);
    return { r: dot(d, b.r), s: dot(d, { x: reference.v.x / n, y: reference.v.y / n, z: reference.v.z / n }), w: dot(d, b.w) };
  }
  return { r: dot(d, b.r), s: dot(d, b.s), w: dot(d, b.w) };
}

export function timeViews(utc, dut1) {
  return { utc: { ...utc }, ut1: B.utcToUt1(utc, dut1), tai: B.utcToTai(utc), tt: B.utcToTt(utc),
    taiMinusUtc: B.taiMinusUtc(utc), dut1, tdbMinusTt: B.tdbMinusTt(B.utcToTt(utc)) };
}

export const norm = (a) => Math.hypot(a.x, a.y, a.z);
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
/** A tiny seeded generator for the JavaScript side (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
