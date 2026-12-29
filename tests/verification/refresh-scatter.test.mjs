/**
 * scripts/refresh-scatter.ts run as the Pages job runs it, with `fetch` stubbed and its files in a temporary folder:
 * nothing is fetched and the repo's public/data/ is never written. Which builds it reads, and when the file already
 * there stays. Each build carries one set of each object, as the catalogue of its day does.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEWEST_FACTORS } from '../../src/provider/set-scatter.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const { fields, sets } = JSON.parse(readFileSync(join(root, 'tests/fixtures/uncertainty/sets.json'), 'utf8'));
/** THEOS-2's month of sets, 57 of them, under other numbers. */
const history = sets['58016'].map((row) => Object.fromEntries(fields.map((f, k) => [f, row[k]])));
const catalogue = (records) => JSON.stringify({ data: { groups: [{ id: 'thai', sets: records }] } });
const HOUR = 3600e3;

let dir = '', out = '';
before(() => {
  dir = mkdtempSync(join(tmpdir(), 'orbitlab-scatter-'));
  out = join(dir, 'set-scatter.json');
  writeFileSync(join(dir, 'satellites.json'), catalogue([history.at(-1)]));
  // the zip a build is kept in: one stored file, its directory and its end
  writeFileSync(join(dir, 'stub.mjs'), `import { readFileSync } from 'node:fs';
const { artifacts, builds } = JSON.parse(readFileSync(${JSON.stringify(join(dir, 'answers.json'))}, 'utf8'));
const NAME = Buffer.from('data/satellites.json');
const zip = (text) => {
  const body = Buffer.from(text), head = Buffer.alloc(30), entry = Buffer.alloc(46), end = Buffer.alloc(22);
  head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(NAME.length, 26);
  entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt32LE(body.length, 20); entry.writeUInt32LE(body.length, 24); entry.writeUInt16LE(NAME.length, 28);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + NAME.length + body.length, 16);
  return Buffer.concat([head, NAME, body, entry, NAME, end]);
};
globalThis.fetch = async (url, { headers }) => {
  let m = /artifacts\\?name=pages-dist&per_page=100&page=(\\d+)$/.exec(url);
  if (m) return new Response(JSON.stringify({ artifacts: artifacts.slice(100 * (m[1] - 1), 100 * m[1]) }));
  m = /artifacts\\/(\\d+)\\/zip$/.exec(url);
  if (m) { console.log('read ' + m[1]); return new Response(null, { status: 302, headers: { location: 'https://store.invalid/' + m[1] } }); }
  m = /^https:\\/\\/store\\.invalid\\/(\\d+)$/.exec(url);
  const text = m && builds[m[1]];
  if (!text) return new Response('', { status: 503 });
  const all = zip(text), [, from, to] = /^bytes=(\\d+)-(\\d+)$/.exec(headers.range);
  return new Response(all.subarray(+from, +to + 1), { status: 206, headers: { 'content-range': 'bytes ' + from + '-' + to + '/' + all.length } });
};
`);
});
after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

/** `count` builds of main, 17 hours apart, that carry `objects` objects; `more`: other artifacts of the name; `broken`: builds the store does not give. */
function answers({ count = 40, objects = FEWEST_FACTORS, more = [], broken = [] } = {}) {
  const now = Date.now(), artifacts = [], builds = {};
  for (let k = 0; k < count; k++) {
    const set = history[Math.round((history.length - 1) * (1 - k / (count - 1)))];
    artifacts.push({ id: k + 1, created_at: new Date(now - HOUR - 17 * HOUR * k).toISOString(), expired: false, workflow_run: { head_branch: 'main', head_repository_id: 7, repository_id: 7 } });
    if (!broken.includes(k)) builds[k + 1] = catalogue(Array.from({ length: objects }, (_, i) => ({ ...set, NORAD_CAT_ID: 1000 + i })));
  }
  writeFileSync(join(dir, 'answers.json'), JSON.stringify({ artifacts: [...artifacts, ...more], builds: { ...builds, 900: '% not a\r\ncatalogue', 901: '{}', 902: '{}', 903: '{}' } }));
}
/** One run; what it printed. The file starts as `old`. */
function run(token = 'token') {
  writeFileSync(out, 'old');
  const { GITHUB_TOKEN: _, GH_TOKEN: __, NODE_OPTIONS: ___, ...env } = process.env;
  return execFileSync(process.execPath, ['--experimental-strip-types', '--import', join(dir, 'stub.mjs'), 'scripts/refresh-scatter.ts'],
    { cwd: root, encoding: 'utf8', stdio: 'pipe', timeout: 60_000, env: { ...env, SCATTER_DATA: dir, ...(token && { GITHUB_TOKEN: token }) } });
}
const kept = () => readFileSync(out, 'utf8') === 'old';
const other = (id, hours, change) => ({ id, created_at: new Date(Date.now() - hours * HOUR).toISOString(), expired: false, workflow_run: { head_branch: 'main', head_repository_id: 7, repository_id: 7 }, ...change });

test('the builds of main in the last 34 days give each object its factors', () => {
  answers({ more: [
    other(901, 9, { workflow_run: { head_branch: 'main', head_repository_id: 8, repository_id: 7 } }), // a fork's branch called main
    other(902, 10, { expired: true }), other(903, 35 * 24), other(904, 11, { workflow_run: { head_branch: 'next', head_repository_id: 7, repository_id: 7 } }),
    other(905, 4), // less than five hours before a build that is read
  ] });
  const said = run(), written = JSON.parse(readFileSync(out, 'utf8'));
  assert.deepEqual([...said.matchAll(/^read (\d+)$/gm)].map((m) => Number(m[1])).sort((a, b) => a - b), Array.from({ length: 40 }, (_, k) => k + 1));
  assert.match(said, /setScatter: 100 of 101 objects, from 4001 element sets in 40 builds/);
  assert.doesNotMatch(said, /::warning/);
  assert.equal(written.dataset, 'setScatter');
  assert.equal(Object.keys(written.data.factors).length, FEWEST_FACTORS);
});

test('builds that cannot be read are told, and the rest are used', () => {
  answers({ broken: [10, 11, 12] });
  const said = run();
  assert.match(said, /::warning::setScatter: only 37 of 40 earlier builds could be read \(the archive's server answered 503 to a range\)\n/);
  assert.equal(kept(), false);
});

test('the file already there stays without a token, with too few builds and with too few objects', () => {
  answers();
  assert.match(run(''), /::warning::setScatter: kept the snapshot already in public\/data\/ \(no GITHUB_TOKEN/);
  assert.equal(kept(), true);
  answers({ count: 19 });
  assert.match(run(), /::warning::setScatter: kept .*only 19 of 19 earlier builds/);
  assert.equal(kept(), true);
  answers({ objects: FEWEST_FACTORS - 1 });
  assert.match(run(), /::warning::setScatter: kept .*factors for only 99 of 100 objects/);
  assert.equal(kept(), true);
});

test('a message of several lines stays one warning', () => {
  answers({ count: 20, more: [other(900, 400)] });
  const lines = run().split('\n').filter((l) => l.includes('could be read'));
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^::warning::setScatter: only 20 of 21 earlier builds could be read \(.*%25 not a%0D%0A/);
});
