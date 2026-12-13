/** The high word is signed (including the sign bit), the low word unsigned.
 * Explicit byte order also works on big-endian hosts. Each access is synchronous
 * and leaves no state for the next operation to depend on. */
const bits = new DataView(new ArrayBuffer(8));

export function high(x: number): number {
  bits.setFloat64(0, x);
  return bits.getInt32(0);
}

export function low(x: number): number {
  bits.setFloat64(0, x);
  return bits.getUint32(4);
}

export function withHigh(x: number, word: number): number {
  bits.setFloat64(0, x);
  bits.setInt32(0, word);
  return bits.getFloat64(0);
}

export function withLow(x: number, word: number): number {
  bits.setFloat64(0, x);
  bits.setUint32(4, word);
  return bits.getFloat64(0);
}
