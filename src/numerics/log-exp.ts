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

// TypeScript port of exp and log in Node 22.23.3's deps/v8/src/base/ieee754.cc.
// See NOTICE.md for attribution and licensing. Keep the grouping of the
// floating-point operations, including the split constants for ln(2).
import { high, low, withHigh } from './words';

const ln2Hi = 6.93147180369123816490e-01;
const ln2Lo = 1.90821492927058770002e-10;
const invLn2 = 1.44269504088896338700e+00;
const twoMinus1000 = 9.33263618503218878990e-302;
const two1023 = 8.988465674311579539e307;
const P1 = 1.66666666666666019037e-01;
const P2 = -2.77777777770155933842e-03;
const P3 = 6.61375632143793436117e-05;
const P4 = -1.65339022054652515390e-06;
const P5 = 4.13813679705723846039e-08;

export function exp(x: number): number {
  const word = high(x);
  const negative = word < 0;
  const hx = word & 0x7fffffff;
  if (hx >= 0x40862e42) {
    if (hx >= 0x7ff00000) {
      if (((hx & 0xfffff) | low(x)) !== 0) return x + x;
      return negative ? 0 : x;
    }
    if (x > 7.09782712893383973096e+02) return Infinity;
    if (x < -7.45133219101941108420e+02) return 0;
  }

  // Reduce x to k * ln(2) + (hi - lo) with |hi - lo| at most half ln(2).
  let k = 0, hi = 0, lo = 0;
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) {
      // V8 supplies the correctly rounded e explicitly for this argument.
      if (x === 1) return 2.718281828459045;
      k = negative ? -1 : 1;
    } else {
      k = (invLn2 * x + (negative ? -0.5 : 0.5)) | 0;
    }
    hi = x - k * ln2Hi;
    lo = k * ln2Lo;
    x = hi - lo;
  } else if (hx < 0x3e300000) {
    return 1 + x;
  }

  const t = x * x;
  const c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  if (k === 0) return 1 - ((x * c) / (c - 2) - x);
  const y = 1 - ((lo - (x * c) / (2 - c)) - hi);

  // Split extreme powers of two to keep the scale factor representable.
  if (k === 1024) return y * 2 * two1023;
  if (k >= -1021) return y * withHigh(0, 0x3ff00000 + (k << 20));
  return y * withHigh(0, 0x3ff00000 + ((k + 1000) << 20)) * twoMinus1000;
}

const two54 = 1.80143985094819840000e+16;
const Lg1 = 6.666666666666735130e-01;
const Lg2 = 3.999999999940941908e-01;
const Lg3 = 2.857142874366239149e-01;
const Lg4 = 2.222219843214978396e-01;
const Lg5 = 1.818357216161805012e-01;
const Lg6 = 1.531383769920937332e-01;
const Lg7 = 1.479819860511658591e-01;

export function log(x: number): number {
  let hx = high(x);
  let k = 0;
  if (hx < 0x00100000) {
    if (((hx & 0x7fffffff) | low(x)) === 0) return -Infinity;
    if (hx < 0) return NaN;
    // Scale a positive subnormal to extract its exponent.
    k = -54;
    x *= two54;
    hx = high(x);
  }
  if (hx >= 0x7ff00000) return x + x;

  // Normalize x = 2^k * (1 + f) around 1.
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  const adjust = (hx + 0x95f64) & 0x100000;
  x = withHigh(x, hx | (adjust ^ 0x3ff00000));
  k += adjust >> 20;
  const f = x - 1;
  if (((2 + hx) & 0x000fffff) < 3) {
    if (f === 0) return k === 0 ? 0 : k * ln2Hi + k * ln2Lo;
    const r = f * f * (0.5 - 0.33333333333333333 * f);
    return k === 0 ? f - r : k * ln2Hi - ((r - k * ln2Lo) - f);
  }

  const s = f / (2 + f);
  const z = s * s;
  const w = z * z;
  const t1 = w * (Lg2 + w * (Lg4 + w * Lg6));
  const t2 = z * (Lg1 + w * (Lg3 + w * (Lg5 + w * Lg7)));
  const r = t2 + t1;
  if (((hx - 0x6147a) | (0x6b851 - hx)) > 0) {
    const halfSquare = 0.5 * f * f;
    if (k === 0) return f - (halfSquare - s * (halfSquare + r));
    return k * ln2Hi - ((halfSquare - (s * (halfSquare + r) + k * ln2Lo)) - f);
  }
  if (k === 0) return f - s * (f - r);
  return k * ln2Hi - ((s * (f - r) - k * ln2Lo) - f);
}
