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
// Ported from Node v22.23.3, deps/v8/src/base/ieee754.cc (pow).
// See NOTICE.md for the V8 license and the source of this port.
import { high, low, withHigh, withLow } from './words';

const L1 = 5.99999999999994648725e-1, L2 = 4.28571428578550184252e-1;
const L3 = 3.33333329818377432918e-1, L4 = 2.72728123808534006489e-1;
const L5 = 2.30660745775561754067e-1, L6 = 2.06975017800338417784e-1;
const P1 = 1.66666666666666019037e-1, P2 = -2.77777777770155933842e-3;
const P3 = 6.61375632143793436117e-5, P4 = -1.65339022054652515390e-6, P5 = 4.13813679705723846039e-8;
const lg2 = 6.93147180559945286227e-1, lg2h = 6.93147182464599609375e-1, lg2l = -1.90465429995776804525e-9;
const ovt = 8.0085662595372944372e-17;
const cp = 9.61796693925975554329e-1, cph = 9.61796700954437255859e-1, cpl = -7.02846165095275826516e-9;
const ivln2 = 1.44269504088896338700, ivln2h = 1.44269502162933349609, ivln2l = 1.92596299112661746887e-8;

/** Return x raised to y. Keep the high/low splits and the order of the compensated sums. */
export function pow(x: number, y: number): number {
  const hx = high(x), lx = low(x), hy = high(y), ly = low(y);
  let ix = hx & 0x7fffffff;
  const iy = hy & 0x7fffffff;
  if ((iy | ly) === 0) return 1;
  if (ix > 0x7ff00000 || (ix === 0x7ff00000 && lx !== 0) ||
      iy > 0x7ff00000 || (iy === 0x7ff00000 && ly !== 0)) return x + y;

  // For a negative base, 0 means non-integer, 1 odd and 2 even.
  let yisint = 0;
  if (hx < 0) {
    if (iy >= 0x43400000) {
      yisint = 2;
    } else if (iy >= 0x3ff00000) {
      const k = (iy >> 20) - 0x3ff;
      if (k > 20) {
        const j = ly >>> (52 - k);
        if ((j << (52 - k)) === (ly | 0)) yisint = 2 - (j & 1);
      } else if (ly === 0) {
        const j = iy >> (20 - k);
        if ((j << (20 - k)) === iy) yisint = 2 - (j & 1);
      }
    }
  }

  if (ly === 0) {
    if (iy === 0x7ff00000) {
      if (((ix - 0x3ff00000) | lx) === 0) return y - y;
      if (ix >= 0x3ff00000) return hy >= 0 ? y : 0;
      return hy < 0 ? -y : 0;
    }
    if (iy === 0x3ff00000) return hy < 0 ? 1 / x : x;
    if (hy === 0x40000000) return x * x;
    if (hy === 0x3fe00000 && hx >= 0) return Math.sqrt(x);
  }

  let ax = Math.abs(x);
  if (lx === 0 && (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000)) {
    const z = hy < 0 ? 1 / ax : ax;
    if (hx < 0 && ix === 0x3ff00000 && yisint === 0) return NaN;
    return yisint === 1 ? -z : z;
  }
  if (hx < 0 && yisint === 0) return NaN;
  const sign = yisint === 1 ? -1 : 1;

  // log2(|x|) = t1 + t2. For very large |y| only x close to ±1 needs the expansion.
  let t1: number, t2: number;
  if (iy > 0x41e00000) {
    if (iy > 0x43f00000) {
      if (ix <= 0x3fefffff) return hy < 0 ? Infinity : 0;
      if (ix >= 0x3ff00000) return hy > 0 ? Infinity : 0;
    }
    if (ix < 0x3fefffff) return sign * (hy < 0 ? Infinity : 0);
    if (ix > 0x3ff00000) return sign * (hy > 0 ? Infinity : 0);
    const t = ax - 1;
    const w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
    const u = ivln2h * t, v = t * ivln2l - w * ivln2;
    t1 = withLow(u + v, 0);
    t2 = v - (t1 - u);
  } else {
    let n = 0;
    if (ix < 0x00100000) {
      ax *= 9007199254740992;
      n -= 53;
      ix = high(ax);
    }
    n += (ix >> 20) - 0x3ff;
    const j = ix & 0x000fffff;
    ix = j | 0x3ff00000;
    const k = j > 0x3988e && j < 0xbb67a ? 1 : 0;
    if (j >= 0xbb67a) {
      n++;
      ix -= 0x00100000;
    }
    ax = withHigh(ax, ix);
    const bp = k ? 1.5 : 1;
    const dph = k ? 5.84962487220764160156e-1 : 0, dpl = k ? 1.35003920212974897128e-8 : 0;

    // ss = (ax - bp) / (ax + bp), split into sh + sl.
    const u = ax - bp, v = 1 / (ax + bp);
    const ss = u * v, sh = withLow(ss, 0);
    const th = withHigh(0, ((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18));
    const tl = ax - (th - bp);
    const sl = v * ((u - sh * th) - sh * tl);
    const s2 = ss * ss;
    let r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
    r += sl * (sh + ss);
    const sh2 = sh * sh;
    const ah = withLow(3 + sh2 + r, 0), al = r - ((ah - 3) - sh2);
    const b = sh * ah, c = sl * ah + al * ss;
    const ph = withLow(b + c, 0), pl = c - (ph - b);
    const zh = cph * ph, zl = cpl * ph + pl * cp + dpl;
    t1 = withLow(((zh + zl) + dph) + n, 0);
    t2 = zl - (((t1 - n) - dph) - zh);
  }

  // Split y and form y * log2(|x|), checking both ends before rounding.
  const y1 = withLow(y, 0);
  const pl = (y - y1) * t1 + y * t2;
  let ph = y1 * t1;
  const z = pl + ph;
  const j = high(z), i = j & 0x7fffffff;
  if (j >= 0x40900000) {
    if (j !== 0x40900000 || low(z) !== 0 || pl + ovt > z - ph) return sign * Infinity;
  } else if (i >= 0x4090cc00) {
    if (i !== 0x4090cc00 || low(z) !== 0 || pl <= z - ph) return sign * 0;
  }

  // Remove the nearest integer n before exponentiating the remainder.
  let n = 0;
  if (i > 0x3fe00000) {
    let k = (i >> 20) - 0x3ff;
    n = j + (0x00100000 >> (k + 1));
    k = ((n & 0x7fffffff) >> 20) - 0x3ff;
    const t = withHigh(0, n & ~(0x000fffff >> k));
    n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
    if (j < 0) n = -n;
    ph -= t;
  }
  const t = withLow(pl + ph, 0);
  const u = t * lg2h, v = (pl - (t - ph)) * lg2 + t * lg2l;
  const a = u + v, w = v - (a - u), a2 = a * a;
  const p = a - a2 * (P1 + a2 * (P2 + a2 * (P3 + a2 * (P4 + a2 * P5))));
  const r = (a * p) / ((p - 2) - (w + a * w));
  const result = 1 - (r - a);
  const h = high(result) + (n << 20);
  // For subnormals, scale in the normal range first and round once at the final multiplication.
  if ((h >> 20) <= 0) return sign * (withHigh(result, h + (54 << 20)) * 5.55111512312578270212e-17);
  return sign * withHigh(result, h);
}
