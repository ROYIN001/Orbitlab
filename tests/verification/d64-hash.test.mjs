import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { after, test } from 'node:test';
import { parseAst } from 'vite';
import { d64Hash, FIXED, OLD_TREES, parseFile, why } from '../../scripts/verification/d64-hash.mjs';
import { ROOT } from '../../scripts/verification/lib.mjs';

// The owner's "10.ก" (2026-12-01): D-64 hashes the files the heavy and fleet runs reach (scripts/verification/
// d64-hash.mjs). The first checks run on the repository's own HEAD. The changed trees are written to a scratch object
// store that reads the repository's objects as an alternate, so neither the working tree nor the repository's objects
// are touched. The resolver and what the script refuses are checked on small scratch repositories of their own.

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
 * `drag-history.test.ts` loads Node's own fs, zlib, crypto, os and process that way, which tsconfig has no types for.
 * A new entry is a file D-64 may miss: find what it loads before adding it here.
 */
const KNOWN_NOT_FOLLOWED = [
  'src/lazy-chunk.ts: import(/* @vite-ignore */ again) (not a literal)',
  'tests/heavy/drag-history.test.ts: import(/* @vite-ignore */ id) (not a literal)',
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
  // the files the old list missed: test helpers, the Orbit code, the configs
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
  // heavy.yml is hashed too, so leave its own line out: what is left differs in the Node line alone
  const withoutYml = (hashed) => hashed.split('\n').filter((line) => !line.startsWith('.github/workflows/heavy.yml ')).join('\n');
  assert.notEqual(withoutYml(moved.hashed), withoutYml(head.hashed));
  assert.equal(withoutYml(moved.hashed), withoutYml(head.hashed).replace(`\nnode ${head.node}\n`, '\nnode 24.0.0\n'));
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

test('the files heavy.yml runs to collect and judge a run are hashed, with what they import', () => {
  const yml = show('.github/workflows/heavy.yml');
  const scripts = [...yml.matchAll(/\bnode\s+(scripts\/[^\s"']+)/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 3, `heavy.yml runs ${scripts.join(', ')}`);
  for (const script of scripts) assert.ok(FIXED.includes(script), `${script}, which heavy.yml runs, is in FIXED`);
  // tests/browser/shard.mjs: aggregate.mjs uses it for browser gates only (scripts/verification/d64-hash.mjs header)
  const browserOnly = ['tests/browser/shard.mjs'];
  for (const file of FIXED.filter((p) => p.endsWith('.mjs'))) {
    for (const edge of parseFile(parseAst, file, show(file)).edges) {
      if (!edge.spec?.startsWith('.')) continue;
      const target = posix.normalize(posix.join(posix.dirname(file), edge.spec));
      assert.ok(FIXED.includes(target) || browserOnly.includes(target), `${file} imports ${target}, which is not hashed`);
    }
  }
  for (const file of FIXED) assert.ok(head.files.includes(file), `${file} is hashed`);
});

// --- scratch repositories ---------------------------------------------------------------------------------------
const synth = mkdtempSync(join(tmpdir(), 'd64-synth-'));
after(() => rmSync(synth, { recursive: true, force: true }));
const heavyConfig = (test, top = '') => `import { defineConfig } from 'vitest/config';\nexport default defineConfig({ ${top}test: { include: ['tests/heavy/**/*.test.ts'], environment: 'node'${test} } });\n`;
/** The least a commit holds for the script to hash it. */
const BASE = {
  ...Object.fromEntries(FIXED.map((f) => [f, `// ${f}\n`])),
  'package.json': JSON.stringify({ type: 'module', dependencies: { three: '0.0.0' }, devDependencies: { '@types/three': '0.0.0', vitest: '0.0.0' } }),
  'tsconfig.json': '{\n  // a comment, as the real one has\n  "compilerOptions": { "strict": true },\n  "include": ["src", "tests"],\n}\n',
  '.github/workflows/heavy.yml': 'jobs:\n  heavy:\n    steps:\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22.0.0\n',
  'vitest.heavy.config.ts': heavyConfig(''),
  'vitest.sixdof-fleet.config.ts': "import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { include: ['tests/sixdof-fleet/**/*.test.ts'], environment: 'node', testTimeout: 3_600_000 } });\n",
  'tests/heavy/a.test.ts': "import { p } from '../../src/physics/p';\nexport const q = p;\n",
  'src/physics/p.ts': 'export const p = 1;\n',
};
let repos = 0;
/** A scratch repository holding BASE with `changes` ({ path: text, { link: target } or null }) and its tree id. */
function synthRepo(changes = {}, { gitlinks = [] } = {}) {
  const dir = join(synth, String(repos++));
  for (const [path, content] of Object.entries({ ...BASE, ...changes })) {
    if (content === null) continue;
    const file = join(dir, path);
    mkdirSync(dirname(file), { recursive: true });
    if (typeof content === 'object') symlinkSync(content.link, file); else writeFileSync(file, content);
  }
  const g = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
  g(['init', '-q']);
  g(['add', '-A', '-f']);
  for (const path of gitlinks) g(['update-index', '--add', '--cacheinfo', `160000,${'1'.repeat(40)},${path}`]);
  return { dir, tree: g(['write-tree']) };
}
const hashOf = ({ dir, tree }) => d64Hash(tree, { cwd: dir });
const notes = (result) => result.notFollowed.map((n) => `${n.file}: ${n.text} (${n.why})`).sort();

test('a scratch repository: specifiers resolve as Vite resolves them, and only what runs is followed', async () => {
  const repo = synthRepo({
    'tests/heavy/resolve.test.ts': [
      "import '../../lib/a';",
      "import '../../lib/dir';",
      "import '../../lib/b.js';",
      "import c from '../../lib/c.txt?raw';",
      "import d from '../../lib/d.json';",
      "import r = require('../../lib/r');",
      "import type { T } from '../../lib/type-only';",
      "import 'three';",
      "import 'three/examples/jsm/x.js';",
      "import { readFileSync } from 'node:fs';",
      "import { join } from 'path';",
      "const g = import.meta.glob(['../../lib/g/*.ts', '!../../lib/g/2.ts'], { eager: true, import: 'default', query: '?raw' });",
      'const t = (name: string) => import(`../../lib/t/${name}.json`);',
      'export { c, d, r, g, t, readFileSync, join };',
    ].join('\n'),
    'lib/a.ts': 'export const a = 1;\n',
    'lib/dir/index.ts': 'export const i = 1;\n',
    'lib/b.ts': 'export const b = 1;\n',
    'lib/c.txt': 'raw\n',
    'lib/d.json': '{}\n',
    'lib/r.ts': 'export = 1;\n',
    'lib/type-only.ts': 'export type T = number;\n',
    'lib/g/1.ts': 'export default 1;\n',
    'lib/g/2.ts': 'export default 2;\n',
    'lib/g/3.js': 'export default 3;\n',
    'lib/t/x.json': '{}\n',
    'lib/t/y.json': '{}\n',
    'lib/t/z.txt': '\n',
    'lib/unused.ts': 'export const u = 1;\n',
  });
  const result = await hashOf(repo);
  assert.deepEqual([...result.parent.keys()].filter((p) => p.startsWith('lib/')).sort(), [
    'lib/a.ts', 'lib/b.ts', 'lib/c.txt', 'lib/d.json', 'lib/dir/index.ts', 'lib/g/1.ts', 'lib/r.ts', 'lib/t/x.json', 'lib/t/y.json',
  ]);
  assert.deepEqual(notes(result), []);
  assert.equal(why(result, 'lib/g/1.ts'), 'tests/heavy/resolve.test.ts → lib/g/1.ts');
  assert.ok(result.files.includes('src/physics/p.ts') && !result.files.includes('lib/unused.ts'));
  assert.deepEqual(result.files.filter((p) => FIXED.includes(p)), [...FIXED].sort());
});

test('a scratch repository: what the script cannot follow is listed', async () => {
  const result = await hashOf(synthRepo({
    'tests/heavy/report.test.ts': [
      '// @vitest-environment ./local-env.ts',
      "import '#internal';",
      "import '@/alias/x';",
      "import 'left-pad';",
      "import '../../lib/none';",
      "const e = import.meta.glob('../../lib/none/*.ts');",
      "const b = import.meta.glob('../../lib/g/*.ts', { base: '../../lib', eager: true });",
      "const al = import.meta.glob('@/g/*.ts');",
      "const u = new URL('https://example.com/x.json', import.meta.url);",
      'export { e, b, al, u };',
    ].join('\n'),
    'lib/g/1.ts': 'export default 1;\n',
  }));
  const file = 'tests/heavy/report.test.ts';
  assert.deepEqual(notes(result), [
    `${file}: @vitest-environment ./local-env.ts (an environment that is not built in)`,
    `${file}: import '#internal'; (bare, and not a package of package.json)`,
    `${file}: import '../../lib/none'; (resolves to no file)`,
    `${file}: import '@/alias/x'; (bare, and not a package of package.json)`,
    `${file}: import 'left-pad'; (bare, and not a package of package.json)`,
    `${file}: import.meta.glob('../../lib/g/*.ts', { base: '../../lib', eager: true }) (glob option base not handled)`,
    `${file}: import.meta.glob('../../lib/none/*.ts') (glob matches no file)`,
    `${file}: import.meta.glob('@/g/*.ts') (glob not relative)`,
    `${file}: new URL('https://example.com/x.json', import.meta.url) (a URL with a scheme)`,
  ]);
  assert.ok(result.files.includes('lib/g/1.ts'), 'a glob with an option it does not handle is still expanded');
});

test('a scratch repository: a config key, a tsconfig, an env file, a link or a submodule the script does not follow is refused', async () => {
  const refused = [
    [{ 'vitest.heavy.config.ts': heavyConfig('', "resolve: { alias: { '@': '/src' } }, ") }, /vitest\.heavy\.config\.ts: "resolve" is not a key this script understands/],
    [{ 'vitest.heavy.config.ts': heavyConfig(", alias: { '@': '/src' }") }, /vitest\.heavy\.config\.ts: "test\.alias" is not a key this script understands/],
    [{ 'vitest.heavy.config.ts': heavyConfig('').replace("environment: 'node'", "environment: './env.ts'") }, /"test\.environment" is "\.\/env\.ts", not one of Vitest's built-in environments/],
    [{ 'vitest.heavy.config.ts': heavyConfig('').replace("'tests/heavy/**/*.test.ts'", "'tests/**/*.test.ts'") }, /"test\.include" holds "tests\/\*\*\/\*\.test\.ts", outside/],
    [{ 'vitest.heavy.config.ts': heavyConfig(', testTimeout: TIMEOUT') }, /"test\.testTimeout" is not a literal/],
    [{ 'vitest.heavy.config.ts': heavyConfig(", setupFiles: ['./tests/missing.ts']") }, /"test\.setupFiles" names "\.\/tests\/missing\.ts", which is no file/],
    [{ 'tsconfig.json': '{ "extends": "./tsconfig.base.json" }\n' }, /tsconfig\.json at .*: "extends"/],
    [{ 'tsconfig.json': '{ "compilerOptions": { "paths": { "@/*": ["src/*"] } } }\n' }, /"compilerOptions\.paths"/],
    [{ 'src/physics/tsconfig.json': '{}\n' }, /src\/physics\/tsconfig\.json at .*: a tsconfig over reached files/],
    [{ 'tsconfig.node.json': '{}\n' }, /tsconfig\.node\.json at .*: a tsconfig over reached files/],
    [{ '.env': 'VITE_X=1\n' }, /\.env at .*: Vite loads it/],
    [{ 'src/physics/p.ts': { link: '../q.ts' }, 'src/q.ts': 'export const p = 1;\n' }, /src\/physics\/p\.ts at .* is a symbolic link/],
    [{ 'tests/heavy/a.test.ts': "import '../../lib/link';\n", 'lib/link.ts': { link: 'a.ts' }, 'lib/a.ts': '\n' }, /lib\/link\.ts at .* is a symbolic link/],
  ];
  for (const [changes, message] of refused) await assert.rejects(hashOf(synthRepo(changes)), message, JSON.stringify(changes));
  await assert.rejects(hashOf(synthRepo({}, { gitlinks: ['src/data/vendor'] })), /src\/data\/vendor at .* is a submodule inside the old list's trees/);
  // what is not over a reached file, and a literal setup file, are fine
  const setup = await hashOf(synthRepo({
    'vitest.heavy.config.ts': heavyConfig(", setupFiles: ['./tests/setup.ts'], globalSetup: 'tests/global.ts'"),
    'tests/setup.ts': "import '../lib/s';\n", 'lib/s.ts': '\n', 'tests/global.ts': '\n', 'docs/tool/tsconfig.json': '{}\n',
  }));
  assert.equal(why(setup, 'lib/s.ts'), 'vitest.heavy.config.ts → tests/setup.ts → lib/s.ts');
  assert.ok(setup.files.includes('tests/global.ts'));
});

test('the command line: exit 1 on a commit it cannot read or a tree it refuses, naming why; exit 2 on a bad flag', () => {
  const run = (args, extra = {}) => spawnSync(process.execPath, ['scripts/verification/d64-hash.mjs', ...args], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ...extra } });
  const missing = run(['d64-no-such-commit']);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /^d64-hash: /m);
  const flag = run(['HEAD', '--bogus']);
  assert.equal(flag.status, 2);
  assert.match(flag.stderr, /^usage: /);
  const repo = synthRepo({ 'vitest.heavy.config.ts': heavyConfig('', "plugins: [], ") });
  const refused = run([repo.tree], { GIT_DIR: join(repo.dir, '.git') });
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /^d64-hash: vitest\.heavy\.config\.ts: "plugins" is not a key this script understands/m);
  const fine = run([synthRepo().tree], { GIT_DIR: join(synth, String(repos - 1), '.git') });
  assert.equal(fine.status, 0, fine.stderr);
  assert.match(fine.stdout, /^D-64 hash [0-9a-f]{64}\n/);
});
