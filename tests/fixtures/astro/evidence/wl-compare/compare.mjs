// Optional W-L numerical comparison. Run from the repository root.
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build, createServer } from 'vite';
import { chromium } from 'playwright';

const read = path => readFileSync(path, 'utf8');
const fixture = file => JSON.parse(read('tests/fixtures/recheck/' + file));
const name = 'results.orbitlab-results.json';
const input = { results: [fixture(name)], lessons: fixture('scenario.orbitlab-lesson.json'), names: [name] };
const test = read('tests/recheck.test.ts');
const table = key => JSON.parse(test.split('const ' + key + ' = ')[1].split(';')[0]);
const flight = table('TOLERANCE'), design = table('DESIGN_TOLERANCE');
for (const file of ['earth-orientation', 'space-weather', 'satellites']) {
  const bytes = readFileSync('public/data/' + file + '.json');
  console.log(file, JSON.parse(bytes).asOf, createHash('sha256').update(bytes).digest('hex'));
}

// Node uses the same read-only tool as tests/recheck.test.ts. No listening socket.
const config = { configFile: false, publicDir: false, logLevel: 'error' };
const server = await createServer({ ...config, server: { middlewareMode: true, hmr: false, ws: false } });
let node, data;
try {
  assert.equal((await server.ssrLoadModule('/src/ui/held.ts')).TEACHER_TOOLS, false);
  data = (await server.ssrLoadModule('/src/physics/flight-data.ts')).FLIGHT_DATA.record;
  const { createLessonTools } = await server.ssrLoadModule('/src/lessons/mcp-tools.ts');
  const tool = createLessonTools({ catalogue: () => [] }).find(t => t.name === 'check_results');
  node = JSON.parse(JSON.stringify(await tool.execute(input)));
  assert.deepEqual(node.lessonFileIssues, []);
  assert.equal(node.files[0].checksum, true);
  assert.equal(node.records.length, 6);
} finally { await server.close(); }

// Chromium gets just the numerical library, with an intercepted secure origin for Web Crypto.
const entry = fileURLToPath(new URL('./engine.mjs', import.meta.url));
const built = await build({ ...config, build: { write: false, minify: false, target: 'es2022',
  lib: { entry, name: 'Engine', formats: ['iife'] } } });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
let web;
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const worker = process.argv.includes('--worker');
  const assets = worker ? readdirSync('dist/assets') : [];
  await page.context().route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== 'https://engine.test') return r.abort();
    if (url.pathname === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
    const asset = url.pathname.slice(8);
    if (!url.pathname.startsWith('/assets/') || !assets.includes(asset) || !asset.endsWith('.js')) return r.abort();
    return r.fulfill({ contentType: 'text/javascript', path: 'dist/assets/' + asset });
  });
  await page.goto('https://engine.test/');
  await page.addScriptTag({ content: built[0].output.find(x => x.type === 'chunk').code });
  web = JSON.parse(await page.evaluate(args => globalThis.Engine.measure(args), input));
  if (worker) {
    const workers = assets.filter(f => /^recheck\.worker-[\w-]+\.js$/.test(f));
    assert.equal(workers.length, 1, 'Build the current source and snapshots before --worker');
    const actual = await page.evaluate(({ url, input }) => new Promise((resolve, reject) => {
      const job = new Worker(url, { type: 'module' });
      job.onerror = e => reject(new Error(e.message));
      job.onmessage = ({ data }) => {
        if (data.type === 'error') reject(new Error(data.message));
        if (data.type === 'result') {
          job.terminate();
          resolve(data.result);
        }
      };
      job.postMessage(globalThis.Engine.prepare(input));
    }), { url: '/assets/' + workers[0], input });
    assert.deepEqual(actual.files, web.files);
    assert.deepEqual(actual.records, web.records);
    assert.equal(actual.stopped, false);
    console.log('Production worker matches all records', actual.app);
  }
  console.log('Node', process.version, 'Chromium', browser.version(), web.counts);
} finally { await browser.close(); }

for (const k of ['files', 'counts', 'stopped']) assert.deepEqual(web[k], node[k], k);
assert.deepEqual(web.data, data);
assert.equal(web.records.length, node.records.length);
const max = { designRelative: 0 };
let fields = 0, criteria = 0;
function compare(key, x, y) {
  if (x == null || y == null) return assert.equal(x, y, key);
  const d = design.kinds[design.measures[key]];
  const scale = Math.max(Math.abs(x), Math.abs(y)), delta = Math.abs(x - y);
  const limit = d ? Math.max(d.abs ?? 0, (d.rel ?? 0) * scale) : flight[key];
  assert.ok(Number.isFinite(delta) && delta <= limit, key + ' delta ' + delta + ' > ' + limit);
  max[key] = Math.max(max[key] ?? 0, delta);
  if (d) max.designRelative = Math.max(max.designRelative ?? 0, delta / (scale || 1));
  fields++;
}
for (const [i, a] of node.records.entries()) {
  const b = web.records[i];
  for (const k of ['lessonId', 'which', 'steps', 'status', 'recordedVerdict', 'recheckedVerdict', 'dataDiffers'])
    assert.deepEqual(b[k], a[k], k);
  compare('flownTo', a.flownTo, b.flownTo);
  assert.equal(b.criteria.length, a.criteria.length);
  for (const [j, c] of a.criteria.entries()) {
    const other = b.criteria[j];
    for (const k of ['id', 'kind', 'measure', 'hook', 'status']) assert.equal(other[k], c[k], k);
    assert.equal(other.rechecked?.state, c.rechecked?.state, c.id);
    const key = c.measure ?? (c.kind === 'event' ? 'event' : 'hook.' + c.hook);
    for (const side of ['value', 'expected']) compare(key, c.rechecked?.[side], other.rechecked?.[side]);
    criteria++;
  }
}
assert.deepEqual([criteria, fields], [20, 27]);
console.log('Per-field checks passed', { criteria, fields, max });
for (const [key, limit] of Object.entries({ flownTo: 1.4e-12, dvLeft: 1.4e-11 })) {
  console.log('S20-WL Task 4', key, max[key], max[key] <= limit ? 'within' : 'EXCEEDS', limit);
  assert.ok(max[key] <= limit, key + ' exceeded S20-WL Task 4');
}
assert.ok(max.designRelative <= 5.4e-15, 'Design comparison exceeded S07 EO-XENG-1');
