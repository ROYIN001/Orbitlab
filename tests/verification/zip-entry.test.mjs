import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readZipEntry } from '../../scripts/zip-entry.mjs';

/** A ZIP of these files as a streaming writer makes it: sizes only in the directory, an extra field only in the files' own headers. */
function zip(files, method = 8) {
  const parts = [], directory = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), extra = Buffer.alloc(9), packed = method === 8 ? deflateRawSync(text) : Buffer.from(text);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(8, 6); head.writeUInt16LE(method, 8); head.writeUInt16LE(n.length, 26); head.writeUInt16LE(extra.length, 28);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(method, 10); entry.writeUInt32LE(packed.length, 20); entry.writeUInt32LE(Buffer.byteLength(text), 24);
    entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    directory.push(entry, n); parts.push(head, n, extra, packed);
    at += 30 + n.length + extra.length + packed.length;
  }
  const dir = Buffer.concat(directory), end = Buffer.alloc(22), count = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}

/** GitHub's store: a range from the start is honoured; anything else brings the whole archive, status 200. */
const serve = (archive, asked = []) => async (_url, range) => {
  const m = /^bytes=(\d+)-(\d+)$/.exec(range);
  if (!m) return { status: 200, total: NaN, bytes: Buffer.alloc(0) };
  const bytes = archive.subarray(Number(m[1]), Number(m[2]) + 1);
  asked.push(bytes.length);
  return { status: 206, total: archive.length, bytes };
};

const FILES = { 'index.html': 'x'.repeat(4e6), 'data/satellites.json': '{"data":"คำ"}', 'data/other.json': '{}' };

test('a file is read by its name, packed or stored, without the rest of the archive', async () => {
  for (const method of [8, 0]) {
    const asked = [], archive = zip(FILES, method);
    assert.equal(await readZipEntry('u', 'data/satellites.json', serve(archive, asked)), FILES['data/satellites.json']);
    if (method === 0) assert.ok(asked.reduce((a, b) => a + b, 0) < archive.length / 3);
  }
});

test('what cannot be read says why', async () => {
  await assert.rejects(readZipEntry('u', 'data/none.json', serve(zip(FILES))), /not in the archive/);
  await assert.rejects(readZipEntry('u', 'a', serve(Buffer.from('a page that says no'))), /not a ZIP/);
  await assert.rejects(readZipEntry('u', 'index.html', serve(zip(FILES, 12))), /method 12/);
  await assert.rejects(readZipEntry('u', 'a', async () => ({ status: 403, total: NaN, bytes: Buffer.alloc(0) })), /403/);
});
