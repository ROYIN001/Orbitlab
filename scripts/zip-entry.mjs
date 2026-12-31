/**
 * One file out of a ZIP on the web, read by HTTP ranges: the end of the
 * archive for its directory, then that file's bytes alone. Enough for the
 * archives GitHub makes of workflow artifacts (no ZIP64, no encryption); it
 * throws on anything else rather than guess.
 * tests/verification/zip-entry.test.mjs.
 */
import { inflateRawSync } from 'node:zlib';

/** The most of the archive's end that is read for its directory: the end record and its longest comment, and thousands of entries. */
const TAIL = 1 << 20;

/** @typedef {(url: string, range: string) => Promise<{ status: number, total: number, bytes: Buffer }>} FetchRange */

/** @type {FetchRange} */
const fetchRange = async (url, range) => {
  const res = await fetch(url, { headers: { range }, signal: AbortSignal.timeout(60_000) });
  const total = Number(res.headers.get('content-range')?.split('/')[1]);
  // the whole archive, or an error's page, is not read
  if (res.status !== 206) await res.body?.cancel();
  return { status: res.status, total, bytes: res.status === 206 ? Buffer.from(await res.arrayBuffer()) : Buffer.alloc(0) };
};

/** The text of the file `name` in the archive at `url`. @param {string} url @param {string} name @param {FetchRange} [get] @returns {Promise<string>} */
export async function readZipEntry(url, name, get = fetchRange) {
  const part = async (from, to) => {
    const r = await get(url, `bytes=${from}-${to}`);
    if (r.status !== 206 || !Number.isFinite(r.total)) throw new Error(`the archive's server answered ${r.status} to a range`);
    return r;
  };
  // its length first: GitHub's store answers a range counted from the end with the whole archive
  const { total } = await part(0, 0);
  const start = Math.max(0, total - TAIL), tail = (await part(start, total - 1)).bytes;
  const end = tail.lastIndexOf(Buffer.from('PK\x05\x06'));
  if (end < 0) throw new Error('not a ZIP');
  let at = tail.readUInt32LE(end + 16) - start;
  if (at < 0) throw new Error('the archive\'s directory is too long');
  for (let left = tail.readUInt16LE(end + 10); left > 0; left--) {
    if (tail.readUInt32LE(at) !== 0x02014b50) throw new Error('a broken ZIP directory');
    const method = tail.readUInt16LE(at + 10), size = tail.readUInt32LE(at + 20), nameLength = tail.readUInt16LE(at + 28);
    const offset = tail.readUInt32LE(at + 42);
    if (tail.toString('utf8', at + 46, at + 46 + nameLength) === name) {
      if (method !== 0 && method !== 8) throw new Error(`${name} is packed by method ${method}`);
      // the file's own header repeats its name, with an extra field that may differ
      const head = (await part(offset, offset + 29)).bytes;
      const from = offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
      const { bytes } = await part(from, from + size - 1);
      if (bytes.length !== size) throw new Error(`${name} came short`);
      return (method === 8 ? inflateRawSync(bytes) : bytes).toString('utf8');
    }
    at += 46 + nameLength + tail.readUInt16LE(at + 30) + tail.readUInt16LE(at + 32);
  }
  throw new Error(`${name} is not in the archive`);
}
