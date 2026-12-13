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

// TypeScript port of V8's fdlibm sine and cosine (Node 22.23.3). See NOTICE.md.
// Preserve the grouping of the arithmetic, including the low part of each remainder.
import { high, withHigh } from './words';

const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03;
const S3 = -1.98412698298579493134e-04, S4 = 2.75573137070700676789e-06;
const S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;

function kernelSin(x: number, y: number, reduced: boolean): number {
  if (Math.abs(x) < 1 / 134217728) return x; // 2^-27
  const z = x * x, v = z * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return reduced ? x - ((z * (0.5 * y - v * r) - y) - v * S1) : x + v * (S1 + z * r);
}

const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03;
const C3 = 2.48015872894767294178e-05, C4 = -2.75573143513906633035e-07;
const C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;

function kernelCos(x: number, y: number, ix: number): number {
  if (ix < 0x3e400000) return 1;
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  if (ix < 0x3fd33333) return 1 - (0.5 * z - (z * r - x * y));
  // Split off a coarse quarter of |x| to keep the last subtraction accurate.
  const qx = ix > 0x3fe90000 ? 0.28125 : withHigh(0, ix - 0x00200000);
  return (1 - qx) - ((0.5 * z - qx) - (z * r - x * y));
}

export function sin(x: number): number {
  const ix = high(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kernelSin(x, 0, false);
  return reduce(x, ix, 0);
}

export function cos(x: number): number {
  const ix = high(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kernelCos(x, 0, ix);
  return reduce(x, ix, 1);
}

// |x| = n π/2 + (a + b). Restore the sign, with a quarter-turn offset for cosine.
function quadrant(x: number, offset: number, n: number, a: number, b: number): number {
  if (x < 0) { n = -n; a = -a; b = -b; }
  const q = (n + offset) & 3;
  const value = (q & 1) ? kernelCos(a, b, high(a) & 0x7fffffff) : kernelSin(a, b, true);
  return (q & 2) ? -value : value;
}

const INV_PIO2 = 6.36619772367581382433e-01;
// Successive 33-bit pieces of π/2 and the residual after each one.
const P1 = 1.57079632673412561417e+00, T1 = 6.07710050650619224932e-11;
const P2 = 6.07710050630396597660e-11, T2 = 2.02226624879595063154e-21;
const P3 = 2.02226624871116645580e-21, T3 = 8.47842766036889956997e-32;

// High words of n π/2. For small n, check for cancellation before refining.
const MULTIPLES = [
  0x3ff921fb, 0x400921fb, 0x4012d97c, 0x401921fb, 0x401f6a7a, 0x4022d97c,
  0x4025fdbb, 0x402921fb, 0x402c463a, 0x402f6a7a, 0x4031475c, 0x4032d97c,
  0x40346b9c, 0x4035fdbb, 0x40378fdb, 0x403921fb, 0x403ab41b, 0x403c463a,
  0x403dd85a, 0x403f6a7a, 0x40407e4c, 0x4041475c, 0x4042106c, 0x4042d97c,
  0x4043a28c, 0x40446b9c, 0x404534ac, 0x4045fdbb, 0x4046c6cb, 0x40478fdb,
  0x404858eb, 0x404921fb,
];

function reduce(x: number, ix: number, offset: number): number {
  if (ix >= 0x7ff00000) return x - x;
  if (ix > 0x413921fb) return reduceLarge(x, ix, offset);
  const t = Math.abs(x);
  if (ix < 0x4002d97c) { // |x| below 3π/4, one subtraction
    let r = t - P1, w = T1;
    if (ix === 0x3ff921fb) { r -= P2; w = T2; }
    const a = r - w;
    return quadrant(x, offset, 1, a, (r - a) - w);
  }

  const n = Math.trunc(t * INV_PIO2 + 0.5);
  let r = t - n * P1, w = n * T1, a = r - w;
  if (n >= 32 || ix === MULTIPLES[n - 1]) {
    const exponent = ix >>> 20;
    if (exponent - ((high(a) >>> 20) & 0x7ff) > 16) {
      const first = r;
      w = n * P2;
      r = first - w;
      w = n * T2 - ((first - r) - w);
      a = r - w;
      if (exponent - ((high(a) >>> 20) & 0x7ff) > 49) {
        const second = r;
        w = n * P3;
        r = second - w;
        w = n * T3 - ((second - r) - w);
        a = r - w;
      }
    }
  }
  return quadrant(x, offset, n, a, (r - a) - w);
}

// Base-2^24 digits of 2/π and the five pieces of π/2 used for double precision.
const TWO_OVER_PI = [
  0xa2f983, 0x6e4e44, 0x1529fc, 0x2757d1, 0xf534dd, 0xc0db62, 0x95993c,
  0x439041, 0xfe5163, 0xabdebb, 0xc561b7, 0x246e3a, 0x424dd2, 0xe00649,
  0x2eea09, 0xd1921c, 0xfe1deb, 0x1cb129, 0xa73ee8, 0x8235f5, 0x2ebb44,
  0x84e99c, 0x7026b4, 0x5f7e41, 0x3991d6, 0x398353, 0x39f49c, 0x845f8b,
  0xbdf928, 0x3b1ff8, 0x97ffde, 0x05980f, 0xef2f11, 0x8b5a0a, 0x6d1f6d,
  0x367ecf, 0x27cb09, 0xb74f46, 0x3f669e, 0x5fea2d, 0x7527ba, 0xc7ebe5,
  0xf17b3d, 0x0739f7, 0x8a5292, 0xea6bfb, 0x5fb11f, 0x8d5d08, 0x560330,
  0x46fc7b, 0x6babf0, 0xcfbc20, 0x9af436, 0x1da9e3, 0x91615e, 0xe61b08,
  0x659985, 0x5f14a0, 0x68408d, 0xffd880, 0x4d7327, 0x310606, 0x1556ca,
  0x73a8c9, 0x60e27b, 0xc08c6b,
];

const PI_OVER_TWO = [
  1.57079625129699707031e+00, 7.54978941586159635335e-08, 5.39030252995776476554e-15,
  3.28200341580791294123e-22, 1.27065575308067607349e-29,
];
const BASE = 0x1000000, JK = 4;

// All scales in this reduction are small integral powers of two.
function powerOfTwo(exponent: number): number {
  return withHigh(0, (exponent + 1023) << 20);
}

/** Large arguments use only the part of |x| × 2/π that survives reduction modulo 8. */
function reduceLarge(x: number, ix: number, offset: number): number {
  // Write |x| as up to three 24-bit pieces, the first scaled by 2^e0.
  const e0 = (ix >>> 20) - 1046;
  let z = withHigh(x, ix - (e0 << 20));
  const parts: number[] = [];
  for (let i = 0; i < 2; i++) {
    parts[i] = Math.trunc(z);
    z = (z - parts[i]) * BASE;
  }
  parts[2] = z;
  const nx = parts[2] ? 3 : parts[1] ? 2 : 1;
  const start = Math.max(0, Math.trunc((e0 - 3) / 24));
  let scale = e0 - 24 * (start + 1);
  const product: number[] = [], digits: number[] = [];
  let last = JK, n: number, roundUp: boolean;
  for (;;) {
    for (let i = product.length; i <= last; i++) {
      let sum = 0;
      for (let j = 0; j < nx && j <= start + i; j++) sum += parts[j] * TWO_OVER_PI[start + i - j];
      product[i] = sum;
    }

    // Propagate carries, storing the least significant digit first.
    z = product[last];
    for (let j = last; j > 0; j--) {
      const carry = Math.trunc(z / BASE);
      digits[last - j] = z - BASE * carry;
      z = product[j - 1] + carry;
    }
    const unit = powerOfTwo(scale);
    z *= unit;
    z -= 8 * Math.floor(z * 0.125);
    n = Math.trunc(z);
    z -= n;
    if (scale > 0) {
      const whole = digits[last - 1] >> (24 - scale);
      n += whole;
      digits[last - 1] -= whole << (24 - scale);
    }
    roundUp = scale < 0 ? z >= 0.5 : (digits[last - 1] >> (23 - scale)) !== 0;
    if (roundUp) {
      // Round n to the nearest integer and take the complement of the fraction.
      n++;
      let carry = 0;
      for (let i = 0; i < last; i++) {
        const digit = digits[i];
        if (carry) digits[i] = BASE - 1 - digit;
        else if (digit) { carry = 1; digits[i] = BASE - digit; }
      }
      if (scale > 0) digits[last - 1] &= 0xffffff >>> scale;
      if (scale < 0) {
        z = 1 - z;
        if (carry) z -= unit;
      }
    }

    // Cancellation can leave too few significant digits. Extend the product and retry.
    if (z !== 0) break;
    let extra = 0;
    for (let i = last - 1; i >= JK; i--) extra |= digits[i];
    if (extra) break;
    let k = 1;
    while (k <= JK && digits[JK - k] === 0) k++;
    last += k;
  }

  if (z === 0) {
    do { last--; scale -= 24; } while (digits[last] === 0);
  } else {
    z *= powerOfTwo(-scale);
    if (z >= BASE) {
      const carry = Math.trunc(z / BASE);
      digits[last] = z - BASE * carry;
      digits[++last] = carry;
      scale += 24;
    } else digits[last] = z;
  }

  // Convert the signed fractional remainder back to radians with the original summation order.
  let factor = powerOfTwo(scale);
  for (let i = last; i >= 0; i--) {
    product[i] = factor * digits[i];
    factor /= BASE;
  }
  const terms: number[] = [];
  for (let i = last; i >= 0; i--) {
    let sum = 0;
    for (let k = 0; k <= JK && k <= last - i; k++) sum += PI_OVER_TWO[k] * product[i + k];
    terms[last - i] = sum;
  }
  let a = 0;
  for (let i = last; i >= 0; i--) a += terms[i];
  let b = terms[0] - a;
  for (let i = 1; i <= last; i++) b += terms[i];
  return quadrant(x, offset, n & 7, roundUp ? -a : a, roundUp ? -b : b);
}
