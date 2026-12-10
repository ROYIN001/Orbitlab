/**
 * The views of the astro tools (P3-E0): one state in GCRF, EME2000, TEME, ITRF and as a geodetic point, one instant in UTC,
 * UT1, TAI and TT, and a vector along the radial, along-track and cross-track axes. No arithmetic of its own: each view is a
 * function of the base, or one of its matrices applied.
 *
 * - TEME is taken as inertial, as the propagator's core does: the matrix is applied to r and to v alike. ITRF is the base's
 *   state function, whose velocity is the one seen from the turning Earth.
 * - Along-track is perpendicular to the position in the orbit plane, not the direction of the velocity.
 * - A non-finite number in a state, a vector, an instant, `dut1` or any of the 56 numbers of the frames gives NaN in every
 *   number returned, for every frame name; so does a frame name that is none of the four. A reference state with r parallel
 *   to v gives NaN (the base's rule). Nothing throws; each function returns a fresh object.
 */
import { type Jd2, tdbMinusTt, taiMinusUtc, utcToTai, utcToTt, utcToUt1 } from '../base/time';
import { type Frames, type State, gcrfToItrfState, itrfToGcrfState, matT, matVec, rswBasis } from '../base/frames';
import { type Geodetic, type V3, geodeticFromEcef } from '../base/geodesy';

export interface TimeViews { utc: Jd2; ut1: Jd2; tai: Jd2; tt: Jd2; taiMinusUtc: number; dut1: number; tdbMinusTt: number }
export type FrameName = 'gcrf' | 'eme2000' | 'teme' | 'itrf';
export interface StateViews { gcrf: State; eme2000: State; teme: State; itrf: State; geodetic: Geodetic }

/** True unless every argument is finite (x * 0 is 0 only for a finite x, and cannot overflow). */
const nonFinite = (...v: number[]) => v.reduce((s, x) => s + x * 0, 0) !== 0;
const NAN3 = (): V3 => ({ x: NaN, y: NaN, z: NaN });
const NAN_STATE = (): State => ({ r: NAN3(), v: NAN3() });
const stateBad = (s: State) => nonFinite(s.r.x, s.r.y, s.r.z, s.v.x, s.v.y, s.v.z);
const framesBad = (f: Frames) =>
  nonFinite(...f.gcrfToItrf, ...f.temeToItrf, ...f.gcrfToTeme, ...f.gcrfToEme2000, ...f.gcrfToPef, ...f.pole, f.gst, f.gmst82);
const isFrame = (n: string) => n === 'gcrf' || n === 'eme2000' || n === 'teme' || n === 'itrf';

/** One instant in UTC, UT1, TAI and TT, with TAI - UTC, UT1 - UTC and TDB - TT (taken at TT). */
export function timeViews(utc: Jd2, dut1: number): TimeViews {
  if (nonFinite(utc.a, utc.b, dut1)) {
    const n = (): Jd2 => ({ a: NaN, b: NaN });
    return { utc: n(), ut1: n(), tai: n(), tt: n(), taiMinusUtc: NaN, dut1: NaN, tdbMinusTt: NaN };
  }
  return {
    utc: { a: utc.a, b: utc.b }, ut1: utcToUt1(utc, dut1), tai: utcToTai(utc), tt: utcToTt(utc),
    taiMinusUtc: taiMinusUtc(utc), dut1, tdbMinusTt: tdbMinusTt(utcToTt(utc)),
  };
}

function through(frame: FrameName, s: State, f: Frames, inverse: boolean): State {
  if (!isFrame(frame) || stateBad(s) || framesBad(f)) return NAN_STATE();
  if (frame === 'gcrf') return { r: { ...s.r }, v: { ...s.v } };
  if (frame === 'itrf') return inverse ? itrfToGcrfState(f, s) : gcrfToItrfState(f, s);
  const m0 = frame === 'eme2000' ? f.gcrfToEme2000 : f.gcrfToTeme;
  const m = inverse ? matT(m0) : m0;
  return { r: matVec(m, s.r), v: matVec(m, s.v) };
}

/** A GCRF state seen in another frame of the same instant; `f` is framesAt(utc, eop) of the base. */
export function fromGcrf(frame: FrameName, s: State, f: Frames): State { return through(frame, s, f, false); }

/** The inverse. */
export function toGcrf(frame: FrameName, s: State, f: Frames): State { return through(frame, s, f, true); }

/** A GCRF state in all four frames and as a geodetic point. */
export function stateViews(gcrf: State, f: Frames): StateViews {
  const itrf = fromGcrf('itrf', gcrf, f);
  return {
    gcrf: fromGcrf('gcrf', gcrf, f), eme2000: fromGcrf('eme2000', gcrf, f), teme: fromGcrf('teme', gcrf, f), itrf,
    geodetic: stateBad(itrf) ? { lat: NaN, lon: NaN, h: NaN } : geodeticFromEcef(itrf.r),
  };
}

/** The components of a vector along the radial, along-track and cross-track axes of a reference state. */
export function rswComponents(reference: State, d: V3): { r: number; s: number; w: number } {
  const b = rswBasis(reference);
  if (nonFinite(d.x, d.y, d.z)) return { r: NaN, s: NaN, w: NaN };
  const dot = (a: V3) => a.x * d.x + a.y * d.y + a.z * d.z;
  return { r: dot(b.r), s: dot(b.s), w: dot(b.w) };
}
