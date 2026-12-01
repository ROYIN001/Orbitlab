import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { parseAst } from 'vite';
import { d64Hash, OLD_TREES, parseFile, why } from '../../scripts/verification/d64-hash.mjs';
import { ROOT } from '../../scripts/verification/lib.mjs';

// The owner's "10.ก" (2026-12-01): D-64 hashes the files the heavy and fleet runs reach (scripts/verification/
// d64-hash.mjs). These checks run on the repository's own HEAD. The changed trees are written to a scratch object store that reads
// the repository's objects as an alternate, so neither the working tree nor the repository's objects are touched.

/** The twelve worker files of the hand-written list (HANDOVER-K2.md §13 until 2026-12-01). */
const OLD_WORKERS = [
  'src/design/requirement-trades.worker.ts', 'src/lessons/recheck.worker.ts', 'src/orbit/lifetime-altitude.worker.ts',
  'src/orbit/reentry.worker.ts', 'src/orbit/screening.worker.ts', 'src/physics/attitude-tune.worker.ts',
  'src/physics/lifetime.worker.ts', 'src/physics/monte-carlo.worker.ts', 'src/physics/tune.worker.ts',
  'src/session/flight.worker.ts', 'src/ui/build/ratings.worker.ts', 'src/ui/build/readiness.worker.ts',
];
/**
 * What the parse cannot follow in the files the suites reach at HEAD, each looked at. `lazy-chunk.ts` imports again
 * the address of a chunk whose first import failed: the module is the one its caller's literal `import()` names.
 * A new entry is a file D-64 may miss: find what it loads before adding it here.
 */
const KNOWN_NOT_FOLLOWED = [
  'src/lazy-chunk.ts: import(/* @vite-ignore */ again) (not a literal)',
];

const git = (args, { env, input } = {}) => execFileSync('git', args, { cwd: ROOT, env: { ...process.env, ...env }, input, encoding: 'utf8' }).trim();
const scratch = mkdtempSync(join(tmpdir(), 'd64-hash-'));
after(() => rmSync(scratch, { recursive: true, force: true }));
mkdirSync(join(scratch, 'objects'));
const env = {
  GIT_OBJECT_DIRECTORY: join(scratch, 'objects'),
  GIT_ALTERNATE_OBJECT_DIRECTORIES: git(['rev-parse', '--path-format=absolute', '--git-path', 'objects']),
  GIT_INDEX_FILE: join(scratch, 'index'),
};

/** HEAD's tree with `changes` ({ path: new content }) written, as a tree id in the scratch store. */
function treeWith(changes) {
  git(['read-tree', 'HEAD'], { env });
  for (const [path, content] of Object.entries(changes)) {
    git(['update-index', '--add', '--cacheinfo', `100644,${git(['hash-object', '-w', '--stdin'], { env, input: content })},${path}`], { env });
  }
  return git(['write-tree'], { env });
}
const show = (path) => git(['show', `HEAD:${path}`]);

const head = await d64Hash('HEAD');
const outsideOld = (p) => !OLD_TREES.some((t) => p.startsWith(t)) && !OLD_WORKERS.includes(p) && p !== 'package-lock.json';

test('the hash is a function of the commit\'s objects: the same each time, for the tree, and from the command line', async () => {
  const again = await d64Hash('HEAD');
  assert.equal(again.sha256, head.sha256);
  assert.deepEqual(again.files, head.files);
  const byTree = await d64Hash(head.tree, { env });
  assert.equal(byTree.sha256, head.sha256);
  const listed = execFileSync(process.execPath, ['scripts/verification/d64-hash.mjs', 'HEAD', '--list'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  assert.equal(listed, head.hashed);
  assert.equal(createHash('sha256').update(listed).digest('hex'), head.sha256);
  assert.match(head.hashed, /\nnode \d+\.\d+\.\d+\n$/);
});

test('every file the old list hashed is hashed, with the reached files beyond it', () => {
  const old = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', ...OLD_TREES.map((t) => t.slice(0, -1))]).split('\n').filter(Boolean);
  const present = new Set(git(['ls-tree', '-r', '--name-only', 'HEAD']).split('\n'));
  old.push('package-lock.json', ...OLD_WORKERS.filter((p) => present.has(p)));
  assert.ok(old.length > 100);
  assert.deepEqual(old.filter((p) => !head.files.includes(p)), []);
  for (const w of OLD_WORKERS.filter((p) => present.has(p))) assert.ok(head.workers.includes(w), `${w} is a worker entry`);
  // the files the old list missed (W-L measurement §4l): test helpers, the Orbit code, the configs
  const beyond = head.files.filter((p) => head.parent.has(p) && outsideOld(p));
  assert.ok(beyond.some((p) => p.startsWith('src/orbit/')), 'a file of src/orbit is reached');
  assert.ok(beyond.some((p) => p.startsWith('tests/') && !p.startsWith('tests/heavy/') && !p.startsWith('tests/sixdof-fleet/')), 'a test helper is reached');
  assert.ok(head.files.includes('vitest.heavy.config.ts') && head.files.includes('vitest.sixdof-fleet.config.ts'));
});

test('a change to a reached file outside the old list changes the hash', async () => {
  // the entry each file was first reached from
  const root = (p) => { let r = p; while (head.parent.get(r)) r = head.parent.get(r).from; return r; };
  const picks = [
    head.files.find((p) => p.startsWith('src/orbit/') && root(p).startsWith('tests/heavy/')),
    head.files.find((p) => /^tests\/[^/]+\.ts$/.test(p) && head.parent.get(p)?.from),
  ];
  for (const path of picks) {
    assert.ok(path && outsideOld(path), `picked ${path}`);
    const changed = await d64Hash(treeWith({ [path]: `${show(path)}\n// d64-hash.test\n` }), { env });
    assert.notEqual(changed.sha256, head.sha256, `${why(head, path)}: a change to it changes the hash`);
    assert.deepEqual(changed.files, head.files);
  }
});

test('a change to a file the runs do not reach leaves the hash as it is', async () => {
  const unreached = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', 'src']).split('\n').find((p) => p.endsWith('.ts') && !head.files.includes(p));
  assert.ok(unreached, 'a source file outside the hash');
  const changed = await d64Hash(treeWith({
    [unreached]: `${show(unreached)}\n// d64-hash.test\n`,
    'README.md': `${show('README.md')}\nd64-hash.test\n`,
    'src/d64-hash-test-only.ts': 'export const unused = 1;\n',
  }), { env });
  assert.equal(changed.sha256, head.sha256, `${unreached} is not reached`);
});

test('the Node version comes from heavy.yml, whose pins must agree', async () => {
  const yml = show('.github/workflows/heavy.yml');
  const moved = await d64Hash(treeWith({ '.github/workflows/heavy.yml': yml.replaceAll(`node-version: ${head.node}`, 'node-version: 24.0.0') }), { env });
  assert.equal(moved.node, '24.0.0');
  assert.notEqual(moved.sha256, head.sha256);
  const split = yml.replace(`node-version: ${head.node}`, 'node-version: 24.0.0');
  await assert.rejects(d64Hash(treeWith({ '.github/workflows/heavy.yml': split }), { env }), /expected one Node version/);
});

test('what the parse cannot follow at HEAD is the list looked at', () => {
  assert.deepEqual(head.notFollowed.map((n) => `${n.file}: ${n.text} (${n.why})`).sort(), KNOWN_NOT_FOLLOWED);
});

test('the parse follows what runs and leaves out what type erasure drops', () => {
  const source = [
    "import type { A } from './type-only';",
    "import { type B } from './all-types';",
    "import { type C, d } from './mixed';",
    "export * from './star';",
    "export type { E } from './type-export';",
    "const f = await import('./dynamic');",
    'const g = await import(`./data/${name}.json`);',
    "const h = import.meta.glob(['../x/*.ts', '!../x/y.ts']);",
    "const w = new Worker(new URL('./w.worker.ts', import.meta.url), { type: 'module' });",
    "const u = new URL('../public/file.json', import.meta.url);",
    'const v = await import(address);',
  ].join('\n');
  const { edges, unfollowed, workers } = parseFile(parseAst, 'src/a/file.ts', source);
  assert.deepEqual(edges.map((e) => [e.kind, e.spec ?? e.pattern ?? e.globs]), [
    ['import', './mixed'], ['import', './star'], ['import()', './dynamic'], ['import()', ['./data/', '.json']],
    ['glob', ['../x/*.ts', '!../x/y.ts']], ['new URL', './w.worker.ts'], ['new URL', '../public/file.json'],
  ]);
  assert.deepEqual(workers, ['./w.worker.ts']);
  assert.deepEqual(unfollowed, ['import(address)']);
});
