// The following is adapted from fdlibm (http://www.netlib.org/fdlibm).
//
// ====================================================
// Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
//
// Developed at SunSoft, a Sun Microsystems, Inc. business.
// Permission to use, copy, modify, and distribute this
// software is freely granted, provided that this notice
// is preserved.
// ====================================================
//
// The original source code covered by the above license above has been
// modified significantly by Google Inc.
// Copyright 2016 the V8 project authors. All rights reserved.
//
// TypeScript port of V8's src/base/ieee754.cc in Node.js 22.23.3.
// See NOTICE.md for attribution and license terms.
import { high, low, withHigh, withLow } from './words';

const pi = 3.14159265358979311600e+00;
const piLo = 1.2246467991473531772e-16;
const pio2Hi = 1.57079632679489655800e+00;
const pio2Lo = 6.12323399573676603587e-17;
const pio4Hi = 7.85398163397448278999e-01;

// asin(x) ≈ x + x·R(x²) on [−0.5, 0.5]. The factor z is part of R here.
// Keep the original grouping throughout, including each low-part correction.
function asinCorrection(z: number): number {
  const pS0 = 1.66666666666666657415e-01;
  const pS1 = -3.25565818622400915405e-01;
  const pS2 = 2.01212532134862925881e-01;
  const pS3 = -4.00555345006794114027e-02;
  const pS4 = 7.91534994289814532176e-04;
  const pS5 = 3.47933107596021167570e-05;
  const qS1 = -2.40339491173441421878e+00;
  const qS2 = 2.02094576023350569471e+00;
  const qS3 = -6.88283971605453293030e-01;
  const qS4 = 7.70381505559019352791e-02;
  const p = z * (pS0 + z * (pS1 + z * (pS2 + z * (pS3 + z * (pS4 + z * pS5)))));
  const q = 1 + z * (qS1 + z * (qS2 + z * (qS3 + z * qS4)));
  return p / q;
}

export function acos(x: number): number {
  const hx = high(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (ix === 0x3ff00000 && low(x) === 0) return hx > 0 ? 0 : pi + 2 * pio2Lo;
    return withHigh(0, 0x7ff40000); // V8's signaling NaN for a domain error.
  }
  if (ix < 0x3fe00000) { // |x| < 0.5
    if (ix <= 0x3c600000) return pio2Hi + pio2Lo;
    const r = asinCorrection(x * x);
    return pio2Hi - (x - (pio2Lo - x * r));
  }
  if (hx < 0) {
    const z = (1 + x) * 0.5;
    const s = Math.sqrt(z);
    const w = asinCorrection(z) * s - pio2Lo;
    return pi - 2 * (s + w);
  }
  const z = (1 - x) * 0.5;
  const s = Math.sqrt(z);
  const df = withLow(s, 0);
  const c = (z - df * df) / (s + df);
  const w = asinCorrection(z) * s + c;
  return 2 * (df + w);
}

export function asin(x: number): number {
  const hx = high(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (ix === 0x3ff00000 && low(x) === 0) return x * pio2Hi + x * pio2Lo;
    return withHigh(0, 0x7ff40000);
  }
  if (ix < 0x3fe00000) { // |x| < 0.5
    if (ix < 0x3e400000) return x; // |x| < 2^-27, including signed zero.
    return x + x * asinCorrection(x * x);
  }
  // asin(|x|) = π/2 − 2 asin(sqrt((1 − |x|)/2)).
  const z = (1 - Math.abs(x)) * 0.5;
  const r = asinCorrection(z);
  const s = Math.sqrt(z);
  let t: number;
  if (ix >= 0x3fef3333) {
    t = pio2Hi - (2 * (s + s * r) - pio2Lo);
  } else {
    const w = withLow(s, 0);
    const c = (z - w * w) / (s + w);
    const p = 2 * s * r - (pio2Lo - 2 * c);
    const q = pio4Hi - 2 * w;
    t = pio4Hi - (p - q);
  }
  return hx > 0 ? t : -t;
}

// High and low parts of atan(0.5), atan(1), atan(1.5) and atan(+∞).
const atanHi = [4.63647609000806093515e-01, pio4Hi, 9.82793723247329054082e-01, pio2Hi];
const atanLo = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, pio2Lo];
const aT = [
  3.33333333333329318027e-01,
  -1.99999999998764832476e-01,
  1.42857142725034663711e-01,
  -1.11111104054623557880e-01,
  9.09088713343650656196e-02,
  -7.69187620504482999495e-02,
  6.66107313738753120669e-02,
  -5.83357013379057348645e-02,
  4.97687799461593236017e-02,
  -3.65315727442169155270e-02,
  1.62858201153657823623e-02,
];

export function atan(x: number): number {
  const hx = high(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x44100000) { // |x| ≥ 2^66
    if (Number.isNaN(x)) return x + x;
    return hx > 0 ? atanHi[3] + atanLo[3] : -atanHi[3] - atanLo[3];
  }
  let id = -1;
  if (ix < 0x3fdc0000) { // |x| < 7/16
    if (ix < 0x3e400000) return x;
  } else {
    x = Math.abs(x);
    if (ix < 0x3fe60000) { // 7/16 ≤ |x| < 11/16
      id = 0;
      x = (2 * x - 1) / (2 + x);
    } else if (ix < 0x3ff30000) { // 11/16 ≤ |x| < 19/16
      id = 1;
      x = (x - 1) / (x + 1);
    } else if (ix < 0x40038000) { // 19/16 ≤ |x| < 39/16
      id = 2;
      x = (x - 1.5) / (1 + 1.5 * x);
    } else {
      id = 3;
      x = -1 / x;
    }
  }
  // Evaluate the odd and even powers of z separately.
  const z = x * x;
  const w = z * z;
  const s1 = z * (aT[0] + w * (aT[2] + w * (aT[4] + w * (aT[6] + w * (aT[8] + w * aT[10])))));
  const s2 = w * (aT[1] + w * (aT[3] + w * (aT[5] + w * (aT[7] + w * aT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  const result = atanHi[id] - ((x * (s1 + s2) - atanLo[id]) - x);
  return hx < 0 ? -result : result;
}

export function atan2(y: number, x: number): number {
  if (Number.isNaN(x) || Number.isNaN(y)) return x + y;
  if (x === 1) return atan(y);
  const hx = high(x);
  const hy = high(y);
  const ix = hx & 0x7fffffff;
  const iy = hy & 0x7fffffff;
  let m = ((hy >>> 31) | ((hx >>> 30) & 2)); // 2·signbit(x) + signbit(y)

  // Preserve the sign of zero on both axes. The original adds a tiny
  // quantity to raise IEEE inexact, which JavaScript does not expose.
  if (y === 0) return m < 2 ? y : m === 2 ? pi : -pi;
  if (x === 0) return hy < 0 ? -pio2Hi : pio2Hi;
  if (ix === 0x7ff00000) {
    if (iy === 0x7ff00000) {
      const angle = m < 2 ? pio4Hi : 3 * pio4Hi;
      return hy < 0 ? -angle : angle;
    }
    if (m < 2) return hy < 0 ? -0 : 0;
    return hy < 0 ? -pi : pi;
  }
  if (iy === 0x7ff00000) return hy < 0 ? -pio2Hi : pio2Hi;

  const k = (iy - ix) >> 20;
  let z: number;
  if (k > 60) {
    z = pio2Hi + 0.5 * piLo;
    m &= 1;
  } else if (hx < 0 && k < -60) {
    z = 0;
  } else {
    z = atan(Math.abs(y / x));
  }
  switch (m) {
    case 0: return z;
    case 1: return -z;
    case 2: return pi - (z - piLo);
    default: return (z - piLo) - pi;
  }
}
