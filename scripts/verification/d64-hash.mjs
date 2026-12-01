// D-64 (DECISIONS.md:60): a green heavy or six-DOF fleet run stands for another commit only while this hash is the
// same at both. Since the owner's "10.ก" of 2026-12-01 the hash covers the files those runs reach, found by this
// script, in place of the hand-written list of HANDOVER-K2.md §13. It reads the commit's git objects, never the
// working tree, so any commit can be hashed without checking it out. It parses with vite from node_modules (`npm ci`).
// Compare two commits by running it on both from one checkout. The rules are this file's, with the two suite configs
// that lib.mjs names (`CONFIGS`) and the glob syntax of select-checks.mjs (`globToRegExp`), both read from the
// checkout: a value recorded earlier compares only while these three files and the parser are unchanged.
//
//   node scripts/verification/d64-hash.mjs [<commit>]               the hash, with the counts (default HEAD)
//   node scripts/verification/d64-hash.mjs <commit> --list          exactly the text that is hashed (`| sha256sum` gives the hash)
//   node scripts/verification/d64-hash.mjs <commit> --why <path>    why a file is in the hash: the chain from an entry
//   node scripts/verification/d64-hash.mjs <commit> --json
//
// Exit 0 with the hash; 1 when the commit cannot be read or holds something the script refuses (below); 2 on a bad flag.
//
// The text hashed is one line per file, "<path> <mode> <blob id>", sorted by path, then "node <version>". The files:
//  - every file reached from the entries. The entries are each file under tests/heavy/ and tests/sixdof-fleet/, the
//    two suites' configs (lib.mjs `CONFIGS`), and every worker the app builds: each `new Worker(new URL('<literal>',
//    import.meta.url))` (or SharedWorker) in src/, found as tests/i18n-worker-path.test.ts finds them, and each src/
//    file named `*.worker.*`. The heavy and fleet runs are Node, which has no web Worker, so the job modules run in
//    the test's own thread; the worker entries are kept because the old list held them. A config's literal
//    `setupFiles` and `globalSetup` are followed from it. Each code file is parsed with the bundler's own parser
//    (vite's `parseAst`, as the i18n test does) and these are followed: imports and re-exports that survive type
//    erasure (`import type` and all-`type` lists do not run and are not followed), `import x = require()`,
//    `import()`, `require()`, `vi.mock`/`vi.importActual`, `import.meta.glob` (patterns expanded over the commit's
//    files) and `new URL(…, import.meta.url)`. A template literal (`./x/${name}.json`) is expanded as a pattern in
//    which each `${…}` matches any text, `/` included. Queries (`?raw`, `?url`) are dropped and the file itself is
//    hashed. A specifier resolves as Vite resolves it: the file itself, `.js` to `.ts` from TypeScript, then the
//    extensions, then `index`. A bare specifier is a package, which is not followed (package-lock.json stands for
//    it), only when the commit's package.json lists it in `dependencies` or `devDependencies` or Node has it built
//    in; any other (`#…`, `@/…`, a name not installed) is not followed and is listed.
//  - every file of the trees the old list hashed (src/physics, src/data, tests/heavy, tests/sixdof-fleet), reached
//    or not, so the hash changes whenever the old one did, a file mode included;
//  - `FIXED`: package-lock.json, package.json (its `type` and what `npm ci` installs), tsconfig.json (read by the
//    transform), .github/workflows/heavy.yml (the runs themselves), and what heavy.yml's jobs run to collect the cases
//    and judge a run: scripts/verification/create-plan.mjs (with scripts/audit-heavy/heavy-expected.json, the reviewed
//    heavy cases), run-vitest.mjs (Vitest's flags and what counts as passed), aggregate.mjs (the union), lib.mjs, and
//    scripts/audit-heavy/run-heavy-file.mjs; and select-checks.mjs, whose glob syntax this script uses. A run judged
//    under another rule is not reused;
//  - the Node version, read from heavy.yml's `node-version` pins, which must all agree.
//
// Refused, exit 1 with the file named: a key of a suite config's exported object outside `CONFIG_KEYS` (a
// `resolve.alias`, a plugin, …), a value there that is not a literal, an `include` outside the two suites' trees, an
// `environment` that is not built in (a local path); a root tsconfig.json with `extends`, `references` or
// `compilerOptions.paths`; another tsconfig*.json in a directory that holds a reached file or one above it; an env
// file Vite loads (`.env`, `.env.local`, `.env.test`, `.env.test.local`); a symbolic link among the hashed files; a
// submodule inside the old list's trees.
//
// Limits. A file read at run time through a path the parse cannot see (`readFileSync` of a computed path, `fetch` of
// a URL built at run time) is not followed; at `d2c015aa` no code file the suites reach calls `readFileSync`,
// `readFile` or `fetch` (the data providers are handed their fetch by the caller). Nor is a `__mocks__` file that a
// `vi.mock` without a factory would load; no file the suites reach calls `vi.mock`. What the parse cannot follow is
// listed as "not followed" (stderr, and `notFollowed` in --json): an `import()`, `new URL` or glob that is not
// literal; a specifier that resolves to no file, or is bare and not a package; a URL of a directory or with a scheme;
// a glob that matches no file, is not relative, or passes an option other than `eager`, `import` and `query`; a test
// file's `@vitest-environment` that is not built in; a worker built in another form, or whose URL resolves to no
// file (in any file of src/). tests/verification/d64-hash.test.mjs pins that list at HEAD, so a new one is looked at.
// Not hashed, though heavy.yml runs them: the verification tests its plan job runs first (`node --test
// tests/verification/*.test.mjs`), which check the tooling, not a flight, and which CI runs on each pull request and
// Pages on main; and tests/browser/shard.mjs with the timings it reads, which aggregate.mjs imports for browser gates
// only.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { isBuiltin } from 'node:module';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIGS as SUITE_CONFIGS, ROOT } from './lib.mjs';
import { globToRegExp } from './select-checks.mjs';

/** The trees and files of the hand-written list (HANDOVER-K2.md §13 until 2026-12-01), kept whole. */
export const OLD_TREES = ['src/physics/', 'src/data/', 'tests/heavy/', 'tests/sixdof-fleet/'];
export const SUITE_DIRS = ['tests/heavy/', 'tests/sixdof-fleet/'];
export const CONFIGS = [SUITE_CONFIGS.heavy, SUITE_CONFIGS['sixdof-fleet']];
/** Hashed at every commit, reached or not: what installs and transforms the suites, and what runs and judges them. */
export const FIXED = [
  'package-lock.json', 'package.json', 'tsconfig.json', '.github/workflows/heavy.yml',
  'scripts/verification/create-plan.mjs', 'scripts/audit-heavy/heavy-expected.json', 'scripts/verification/run-vitest.mjs',
  'scripts/verification/aggregate.mjs', 'scripts/verification/lib.mjs', 'scripts/audit-heavy/run-heavy-file.mjs',
  'scripts/verification/select-checks.mjs',
];
/** The keys of a suite config's exported object that this script understands; any other is refused. */
export const CONFIG_KEYS = { '': ['test'], test: ['include', 'exclude', 'environment', 'testTimeout', 'hookTimeout', 'setupFiles', 'globalSetup'] };
const ENVIRONMENTS = ['node', 'jsdom', 'happy-dom', 'edge-runtime'];
const GLOB_OPTIONS = ['eager', 'import', 'query'];
const ENV_FILES = ['.env', '.env.local', '.env.test', '.env.test.local'];
const WORKFLOW = '.github/workflows/heavy.yml';
const CODE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const EXTENSIONS = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'];
const SYMLINK = '120000';

const sha256 = (text) => createHash('sha256').update(text).digest('hex');

function gitRunner(cwd, env) {
  return (args, input) => execFileSync('git', args, { cwd, env: env ? { ...process.env, ...env } : process.env, input, maxBuffer: 1 << 30 });
}

/** `git cat-file --batch` for many objects at once: id → Buffer. */
function catBlobs(git, ids) {
  const out = new Map();
  if (!ids.length) return out;
  const buf = git(['cat-file', '--batch'], `${ids.join('\n')}\n`);
  let at = 0;
  for (const id of ids) {
    const eol = buf.indexOf(10, at);
    const header = buf.subarray(at, eol).toString('utf8').split(' ');
    if (header[1] !== 'blob') throw new Error(`git cat-file: ${id} is ${header.slice(1).join(' ')}`);
    const size = Number(header[2]);
    out.set(id, buf.subarray(eol + 1, eol + 1 + size));
    at = eol + 1 + size + 1;
  }
  return out;
}

// --- the parse ------------------------------------------------------------------------------------------------
const isNode = (v) => typeof v === 'object' && v !== null && typeof v.type === 'string';
function walkNodes(node, visit) {
  if (Array.isArray(node)) { for (const item of node) walkNodes(item, visit); return; }
  if (!isNode(node)) return;
  visit(node);
  for (const [key, value] of Object.entries(node)) if (key !== 'type' && typeof value === 'object') walkNodes(value, visit);
}
const literal = (n) => (isNode(n) && n.type === 'Literal' && typeof n.value === 'string' ? n.value : null);
const isImportMeta = (n) => isNode(n) && n.type === 'MetaProperty' && n.meta?.name === 'import' && n.property?.name === 'meta';
const isMetaUrl = (n) => isNode(n) && n.type === 'MemberExpression' && isImportMeta(n.object) && n.property?.name === 'url';
/** A property's key as written (`a` or `'a'`), or null when it is computed, a spread or a method. */
const keyName = (p) => (p.type === 'Property' && !p.computed && p.kind === 'init' && !p.method
  ? (p.key?.type === 'Identifier' ? p.key.name : literal(p.key)) : null);
/** A string literal, or a template literal as a pattern: `${…}` becomes a wildcard. */
function stringOrPattern(n) {
  const lit = literal(n);
  if (lit !== null) return { spec: lit };
  if (isNode(n) && n.type === 'TemplateLiteral') {
    const parts = n.quasis.map((q) => q.value.cooked);
    return n.expressions.length ? { pattern: parts } : { spec: parts.join('') };
  }
  return null;
}
const langOf = (path) => (/\.[cm]?ts$/.test(path) ? 'ts' : path.endsWith('.tsx') ? 'tsx' : path.endsWith('.jsx') ? 'jsx' : 'js');

/**
 * The edges of one code file: { kind, spec } for a specifier, { kind, pattern } for a template literal, { kind, globs,
 * options } for import.meta.glob (`options`: the keys of its options it does not handle); `unfollowed` holds the
 * source text of what cannot be followed; `workers` the literal URLs of `new Worker(new URL(…))` (null when not in
 * that form).
 */
export function parseFile(parseAst, path, text) {
  let ast;
  try { ast = parseAst(text, { lang: langOf(path) }); } catch (error) { throw new Error(`${path}: cannot parse: ${error.message}`); }
  const edges = [], unfollowed = [], workers = [];
  const src = (n) => text.slice(n.start, n.end).replace(/\s+/g, ' ').slice(0, 160);
  const add = (kind, node, arg) => {
    const p = stringOrPattern(arg);
    if (p) edges.push({ kind, ...p, text: src(node) });
    else unfollowed.push(src(node));
  };
  for (const stmt of ast.body) {
    const spec = literal(stmt.source);
    if (spec === null) continue;
    if (stmt.type === 'ImportDeclaration') {
      if (stmt.importKind === 'type') continue;
      const specs = stmt.specifiers ?? [];
      if (specs.length > 0 && specs.every((s) => s.type === 'ImportSpecifier' && s.importKind === 'type')) continue;
      edges.push({ kind: 'import', spec, text: src(stmt) });
    } else if (stmt.type === 'ExportNamedDeclaration' || stmt.type === 'ExportAllDeclaration') {
      if (stmt.exportKind === 'type') continue;
      const specs = stmt.specifiers ?? [];
      if (specs.length > 0 && specs.every((s) => s.exportKind === 'type')) continue;
      edges.push({ kind: 'import', spec, text: src(stmt) });
    }
  }
  walkNodes(ast.body, (n) => {
    if (n.type === 'ImportExpression') add('import()', n, n.source);
    else if (n.type === 'TSImportEqualsDeclaration') {
      if (n.importKind !== 'type' && n.moduleReference?.type === 'TSExternalModuleReference') add('import =', n, n.moduleReference.expression);
    } else if (n.type === 'CallExpression') {
      const callee = n.callee;
      const args = n.arguments ?? [];
      if (callee?.type === 'MemberExpression' && isImportMeta(callee.object) && callee.property?.name === 'glob') {
        const arg = args[0];
        const globs = literal(arg) !== null ? [literal(arg)]
          : isNode(arg) && arg.type === 'ArrayExpression' && arg.elements.every((e) => literal(e) !== null) ? arg.elements.map(literal) : null;
        const opts = args[1];
        const options = opts === undefined ? []
          : isNode(opts) && opts.type === 'ObjectExpression' ? opts.properties.map((p) => keyName(p) ?? src(p)).filter((k) => !GLOB_OPTIONS.includes(k))
            : [src(opts)];
        if (globs) edges.push({ kind: 'glob', globs, options, text: src(n) }); else unfollowed.push(src(n));
      } else if (callee?.type === 'Identifier' && callee.name === 'require' && args.length) add('require', n, args[0]);
      else if (callee?.type === 'MemberExpression' && callee.object?.type === 'Identifier' && callee.object.name === 'vi'
        && ['mock', 'doMock', 'importActual', 'importMock'].includes(callee.property?.name) && args.length) add(`vi.${callee.property.name}`, n, args[0]);
    } else if (n.type === 'NewExpression') {
      const callee = n.callee;
      const name = callee?.type === 'Identifier' ? callee.name : callee?.type === 'MemberExpression' ? callee.property?.name : null;
      const args = n.arguments ?? [];
      if (name === 'URL' && args.length >= 2 && isMetaUrl(args[1])) add('new URL', n, args[0]);
      if (name === 'Worker' || name === 'SharedWorker') {
        const url = args[0];
        const inner = isNode(url) && url.type === 'NewExpression' && url.callee?.name === 'URL' ? url.arguments ?? [] : [];
        const lit = isMetaUrl(inner[1]) ? literal(inner[0]) : null;
        workers.push(lit);
        if (lit === null) unfollowed.push(src(n));
      }
    }
  });
  return { edges, unfollowed, workers };
}

/** The object literal an expression denotes, or null. */
const objectOf = (n) => (isNode(n) && n.type === 'ObjectExpression' ? n : null);
/** A literal value: a string, a number or a boolean, or an array of strings. */
function literalValue(n) {
  if (isNode(n) && n.type === 'Literal' && ['string', 'number', 'boolean'].includes(typeof n.value)) return n.value;
  if (isNode(n) && n.type === 'ArrayExpression' && n.elements.every((e) => isNode(e) && e.type === 'Literal' && typeof e.value === 'string')) return n.elements.map((e) => e.value);
  return undefined;
}

/**
 * What a suite config names, checked against what this script understands: the files its `setupFiles` and
 * `globalSetup` name. Throws, naming the config and the key, on anything else.
 */
export function readConfig(parseAst, path, text) {
  const fail = (what) => { throw new Error(`${path}: ${what}; scripts/verification/d64-hash.mjs does not follow it (CONFIG_KEYS)`); };
  let ast;
  try { ast = parseAst(text, { lang: langOf(path) }); } catch (error) { throw new Error(`${path}: cannot parse: ${error.message}`); }
  const exported = ast.body.find((s) => s.type === 'ExportDefaultDeclaration')?.declaration;
  const call = isNode(exported) && exported.type === 'CallExpression' && exported.callee?.type === 'Identifier'
    && ['defineConfig', 'defineProject'].includes(exported.callee.name) && exported.arguments.length === 1 ? exported.arguments[0] : exported;
  const config = objectOf(call);
  if (!config) fail('the default export is not an object literal, or defineConfig of one');
  const out = { setup: [] };
  const read = (object, scope) => {
    for (const p of object.properties) {
      const key = keyName(p);
      const name = scope ? `${scope}.${key ?? '…'}` : key ?? '…';
      if (key === null || !CONFIG_KEYS[scope].includes(key)) fail(`"${name}" is not a key this script understands`);
      if (key in CONFIG_KEYS) { const inner = objectOf(p.value); if (!inner) fail(`"${name}" is not an object literal`); read(inner, key); continue; }
      const value = literalValue(p.value);
      if (value === undefined) fail(`"${name}" is not a literal`);
      if (key === 'include') {
        for (const glob of [value].flat()) if (!SUITE_DIRS.some((d) => String(glob).startsWith(d))) fail(`"${name}" holds ${JSON.stringify(glob)}, outside ${SUITE_DIRS.join(' and ')}`);
      } else if (key === 'environment' && !ENVIRONMENTS.includes(value)) fail(`"${name}" is ${JSON.stringify(value)}, not one of Vitest's built-in environments`);
      else if (key === 'setupFiles' || key === 'globalSetup') for (const file of [value].flat()) out.setup.push({ key: name, file: String(file) });
    }
  };
  read(config, '');
  return out;
}

/** JSON with comments (tsconfig.json) read through the parser as an object literal. */
function jsoncObject(parseAst, path, text) {
  let ast;
  try { ast = parseAst(`(${text}\n)`, { lang: 'js' }); } catch (error) { throw new Error(`${path}: cannot parse: ${error.message}`); }
  const object = objectOf(ast.body[0]?.expression);
  if (!object) throw new Error(`${path}: not an object`);
  return object;
}
const property = (object, key) => object?.properties.find((p) => keyName(p) === key);

// --- resolution against the commit's files ---------------------------------------------------------------------
function resolveSpec(files, from, spec) {
  const clean = spec.replace(/[?#].*$/, '');
  let base;
  if (clean.startsWith('./') || clean.startsWith('../') || clean === '.' || clean === '..') base = posix.normalize(posix.join(posix.dirname(from), clean));
  else if (clean.startsWith('/')) base = posix.normalize(clean.slice(1));
  else return { bare: true };
  if (base.startsWith('../')) return { missing: true };
  const tries = [base];
  if (/\.(?:js|jsx|mjs|cjs)$/.test(base) && /\.[cm]?tsx?$/.test(from)) tries.push(base.replace(/\.js$/, '.ts'), base.replace(/\.js$/, '.tsx'), base.replace(/\.jsx$/, '.tsx'), base.replace(/\.mjs$/, '.mts'), base.replace(/\.cjs$/, '.cts'));
  for (const ext of EXTENSIONS) tries.push(`${base}${ext}`);
  for (const ext of EXTENSIONS) tries.push(`${base}/index${ext}`);
  const hit = tries.find((p) => files.has(p));
  return hit ? { path: hit } : { missing: true, directory: isDirectory(files, base) };
}

/** A URL is exact: no extension or index is tried. Without a scheme it is relative to the file, as URLs are. */
function resolveUrl(files, from, spec) {
  if (/^[a-z][a-z\d+.-]*:/i.test(spec)) return { scheme: true };
  const clean = spec.replace(/[?#].*$/, '');
  const base = clean.startsWith('/') ? posix.normalize(clean.slice(1)) : posix.normalize(posix.join(posix.dirname(from), clean));
  if (base.startsWith('../')) return { missing: true };
  if (files.has(base)) return { path: base };
  return { missing: true, directory: isDirectory(files, base) };
}

/** A bare specifier is a package only when the commit's package.json installs it or Node has it built in. */
function isPackage(spec, packages) {
  if (spec.startsWith('#')) return false;
  const clean = spec.replace(/\?.*$/, '');
  if (isBuiltin(clean)) return true;
  const parts = clean.split('/');
  const name = clean.startsWith('@') ? (parts.length > 1 && parts[0].length > 1 ? `${parts[0]}/${parts[1]}` : null) : parts[0];
  return name !== null && packages.has(name);
}

const isDirectory = (files, base) => base === '.' || base === '' || [...files.keys()].some((p) => p.startsWith(`${base.replace(/\/$/, '')}/`));
const escapeRe = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
const isRelative = (s) => s.startsWith('./') || s.startsWith('../') || s.startsWith('/');
function expandPattern(files, from, parts) {
  const head = parts[0];
  if (!isRelative(head)) return null;
  const re = new RegExp(`^${parts.map(escapeRe).join('.*')}$`);
  const dir = posix.dirname(from);
  return [...files.keys()].filter((p) => {
    const relTo = head.startsWith('/') ? `/${p}` : posix.relative(dir, p);
    const spec = relTo.startsWith('.') || relTo.startsWith('/') ? relTo : `./${relTo}`;
    return re.test(spec);
  });
}

/** The files a glob call matches; `notRelative` holds its patterns Vite would refuse or take through an alias. */
function expandGlobs(files, from, globs) {
  const dir = posix.dirname(from);
  const toRe = (g) => globToRegExp(g.startsWith('/') ? posix.normalize(g.slice(1)) : posix.normalize(posix.join(dir, g)));
  const body = (g) => (g.startsWith('!') ? g.slice(1) : g);
  const pos = globs.filter((g) => !g.startsWith('!') && isRelative(g)).map(toRe);
  const neg = globs.filter((g) => g.startsWith('!') && isRelative(body(g))).map((g) => toRe(body(g)));
  return {
    notRelative: globs.filter((g) => !isRelative(body(g))),
    hits: [...files.keys()].filter((p) => pos.some((re) => re.test(p)) && !neg.some((re) => re.test(p))),
  };
}

// --- the hash -------------------------------------------------------------------------------------------------
/** Parses by blob id and extension: the same content parses the same, whichever commit or path holds it. */
const PARSED = new Map();
const parseKey = (p, files) => `${files.get(p).oid}${posix.extname(p)}`;

/**
 * D-64's hash at `rev` (a commit, or any tree-ish). `cwd` is the repository read and `env` is passed to every git
 * call (the test reads scratch object stores through them). Returns the hashed text, its SHA-256 and how each file
 * came in. Throws on what the header calls refused.
 */
export async function d64Hash(rev = 'HEAD', { cwd = ROOT, env } = {}) {
  const git = gitRunner(cwd, env);
  const { parseAst } = await import('vite');
  const tree = git(['rev-parse', '--verify', '--end-of-options', `${rev}^{tree}`]).toString().trim();
  let commit = null;
  try { commit = git(['rev-parse', '--verify', '--quiet', '--end-of-options', `${rev}^{commit}`]).toString().trim() || null; } catch { commit = null; }

  const files = new Map();
  for (const rec of git(['ls-tree', '-r', '-z', '--full-tree', tree]).toString('utf8').split('\0')) {
    if (!rec) continue;
    const tab = rec.indexOf('\t');
    const [mode, type, oid] = rec.slice(0, tab).split(' ');
    const path = rec.slice(tab + 1);
    if (type === 'blob') files.set(path, { mode, oid });
    else if (OLD_TREES.some((t) => path.startsWith(t))) throw new Error(`${path} at ${rev} is a ${type === 'commit' ? 'submodule' : type} inside the old list's trees: it has no content to hash`);
  }
  for (const f of [...CONFIGS, ...FIXED]) if (!files.has(f)) throw new Error(`${f} is not in ${rev}`);
  const regular = (p) => { if (files.get(p).mode === SYMLINK) throw new Error(`${p} at ${rev} is a symbolic link: the hash would hold the link, not the file it names`); };

  const text = new Map();
  const load = (paths) => {
    const need = [...new Set(paths.filter((p) => !text.has(p) && !PARSED.has(parseKey(p, files))).map((p) => files.get(p).oid))];
    const blobs = catBlobs(git, need);
    for (const p of paths) if (!text.has(p) && blobs.has(files.get(p).oid)) text.set(p, blobs.get(files.get(p).oid).toString('utf8'));
  };
  const read = (p) => { if (!text.has(p)) text.set(p, catBlobs(git, [files.get(p).oid]).get(files.get(p).oid).toString('utf8')); return text.get(p); };
  const parse = (p) => {
    const key = parseKey(p, files);
    if (!PARSED.has(key)) PARSED.set(key, parseFile(parseAst, p, text.get(p)));
    return PARSED.get(key);
  };
  const pkg = JSON.parse(read('package.json'));
  const packages = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);

  // the workers the app builds: the literal URLs of `new Worker(new URL(…))` in src/, and src/ files named *.worker.*
  const notFollowed = [];
  const note = (file, textOf, why) => { if (!notFollowed.some((n) => n.file === file && n.text === textOf && n.why === why)) notFollowed.push({ file, text: textOf, why }); };
  const srcCode = [...files.keys()].filter((p) => p.startsWith('src/') && CODE.test(p));
  const workers = new Set(srcCode.filter((p) => /\.worker\.[^/]+$/.test(p)));
  const srcParsed = srcCode.filter((p) => files.get(p).mode !== SYMLINK);
  load(srcParsed);
  for (const p of srcParsed) {
    if (!PARSED.has(parseKey(p, files)) && !/\b(?:Shared)?Worker\s*\(/.test(text.get(p))) continue;
    const parsed = parse(p);
    if (parsed.workers.includes(null)) for (const t of parsed.unfollowed.filter((u) => /\bnew\s+(?:\w+\.)?(?:Shared)?Worker\b/.test(u))) note(p, t, 'a worker built in another form');
    for (const url of parsed.workers) {
      if (url === null) continue;
      const hit = resolveUrl(files, p, url);
      if (hit.path) workers.add(hit.path);
      else note(p, url, hit.scheme ? 'a worker URL with a scheme' : 'a worker URL that resolves to no file');
    }
  }

  // the configs: what they name is followed, anything else is refused
  const configs = CONFIGS.map((c) => { regular(c); return [c, readConfig(parseAst, c, read(c))]; });
  const suiteFiles = [...files.keys()].filter((p) => SUITE_DIRS.some((d) => p.startsWith(d)));
  const entries = [...new Set([...suiteFiles, ...CONFIGS, ...[...workers].sort()])];
  for (const e of entries) regular(e);
  const parent = new Map(entries.map((e) => [e, null]));
  let frontier = [...entries];
  const reach = (from, to, edgeText, next) => {
    if (parent.has(to)) return;
    regular(to);
    parent.set(to, { from, text: edgeText });
    next.push(to);
  };
  for (const [config, { setup }] of configs) {
    for (const { key, file } of setup) {
      const hit = resolveSpec(files, config, `./${file.replace(/^\.?\//, '')}`);
      if (!hit.path) throw new Error(`${config}: "${key}" names ${JSON.stringify(file)}, which is no file in ${rev}`);
      reach(config, hit.path, `${key}: ${file}`, frontier);
    }
  }
  while (frontier.length) {
    const code = frontier.filter((p) => CODE.test(p));
    load(code);
    const next = [];
    for (const from of code) {
      const { edges, unfollowed } = parse(from);
      for (const t of unfollowed) if (!notFollowed.some((n) => n.file === from && n.text === t)) note(from, t, 'not a literal');
      if (SUITE_DIRS.some((d) => from.startsWith(d))) {
        const environment = /@vitest-environment\s+([^\s*]+)/.exec(text.get(from) ?? '')?.[1];
        if (environment && !ENVIRONMENTS.includes(environment)) note(from, `@vitest-environment ${environment}`, 'an environment that is not built in');
      }
      for (const edge of edges) {
        if (edge.kind === 'glob') {
          if (edge.options.length) note(from, edge.text, `glob option ${edge.options.join(', ')} not handled`);
          const { hits, notRelative } = expandGlobs(files, from, edge.globs);
          if (notRelative.length) note(from, edge.text, 'glob not relative');
          else if (!hits.length) note(from, edge.text, 'glob matches no file');
          for (const to of hits) reach(from, to, edge.text, next);
          continue;
        }
        if (edge.pattern) {
          const hits = expandPattern(files, from, edge.pattern);
          if (!hits) note(from, edge.text, 'pattern not relative');
          else if (!hits.length) note(from, edge.text, 'pattern matches no file');
          else for (const to of hits) reach(from, to, edge.text, next);
          continue;
        }
        const hit = edge.kind === 'new URL' ? resolveUrl(files, from, edge.spec) : resolveSpec(files, from, edge.spec);
        if (hit.bare) { if (!isPackage(edge.spec, packages)) note(from, edge.text, 'bare, and not a package of package.json'); continue; }
        if (hit.scheme) { note(from, edge.text, 'a URL with a scheme'); continue; }
        if (hit.path) reach(from, hit.path, edge.text, next);
        else note(from, edge.text, hit.directory ? 'a directory' : 'resolves to no file');
      }
    }
    frontier = next;
  }

  const reached = new Set(parent.keys());
  const kept = [...files.keys()].filter((p) => !reached.has(p) && OLD_TREES.some((t) => p.startsWith(t)));
  const fixed = FIXED.filter((p) => !reached.has(p));
  const listed = [...new Set([...reached, ...kept, ...fixed])].sort();
  for (const p of listed) regular(p);

  // what else the transform and Vite read: tsconfig.json alone, as it stands, and no env file
  const tsconfig = jsoncObject(parseAst, 'tsconfig.json', read('tsconfig.json'));
  for (const key of ['extends', 'references']) if (property(tsconfig, key)) throw new Error(`tsconfig.json at ${rev}: "${key}" brings in another tsconfig, which this script does not hash`);
  if (property(objectOf(property(tsconfig, 'compilerOptions')?.value), 'paths')) throw new Error(`tsconfig.json at ${rev}: "compilerOptions.paths" maps specifiers this script does not resolve`);
  const dirs = new Set(['.']);
  for (const p of reached) for (let d = posix.dirname(p); d !== '.'; d = posix.dirname(d)) dirs.add(d);
  for (const p of files.keys()) {
    if (/(?:^|\/)tsconfig[^/]*\.json$/.test(p) && p !== 'tsconfig.json' && dirs.has(posix.dirname(p))) throw new Error(`${p} at ${rev}: a tsconfig over reached files other than the root's, which this script does not read`);
    if (ENV_FILES.includes(p)) throw new Error(`${p} at ${rev}: Vite loads it into import.meta.env, and this script does not hash it`);
  }

  const workflow = read(WORKFLOW);
  const pins = [...workflow.matchAll(/node-version:\s*['"]?([0-9][0-9.]*)['"]?/g)].map((m) => m[1]);
  if (!pins.length || new Set(pins).size !== 1) throw new Error(`${WORKFLOW} at ${rev}: expected one Node version, found ${JSON.stringify(pins)}`);
  const node = pins[0];

  const hashed = `${listed.map((p) => `${p} ${files.get(p).mode} ${files.get(p).oid}`).join('\n')}\nnode ${node}\n`;
  return {
    rev, commit, tree, node, sha256: sha256(hashed), hashed,
    counts: { files: listed.length, entries: entries.length, workers: workers.size, reached: reached.size, kept: kept.length, fixed: fixed.length },
    files: listed, workers: [...workers].sort(), entries, parent, notFollowed,
  };
}

/** The chain of imports from an entry to `path`, as "a → b → c". */
export function why(result, path) {
  if (!result.parent.has(path)) {
    if (result.files.includes(path)) return `${path}: ${FIXED.includes(path) ? 'hashed as a fixed file' : 'kept whole with the old list\'s trees'}`;
    return `${path}: not hashed`;
  }
  const chain = [];
  for (let p = path; p; p = result.parent.get(p)?.from) chain.unshift(p);
  return `${chain.join(' → ')}${chain.length === 1 ? ' (an entry)' : ''}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const flag = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
  const list = flag('--list'), json = flag('--json');
  const wi = args.indexOf('--why');
  const whyPath = wi >= 0 ? args.splice(wi, 2)[1] : null;
  if (args.length > 1 || args.some((a) => a.startsWith('--')) || (wi >= 0 && !whyPath)) {
    console.error('usage: node scripts/verification/d64-hash.mjs [<commit>] [--list | --json | --why <path>]');
    process.exit(2);
  }
  let result;
  try {
    result = await d64Hash(args[0] ?? 'HEAD');
  } catch (error) {
    console.error(`d64-hash: ${String(error.message).split('\n')[0]}`);
    process.exit(1);
  }
  for (const n of result.notFollowed) console.error(`not followed (${n.why}): ${n.file}: ${n.text}`);
  if (list) process.stdout.write(result.hashed);
  else if (json) {
    const { parent, hashed, ...rest } = result;
    console.log(JSON.stringify({ ...rest, reachedBy: Object.fromEntries([...parent].map(([p, v]) => [p, v?.from ?? null])) }, null, 2));
  } else if (whyPath) console.log(why(result, whyPath));
  else {
    const c = result.counts;
    console.log(`D-64 hash ${result.sha256}`);
    console.log(`${result.commit ? 'commit' : 'tree'} ${result.commit ?? result.tree}; node ${result.node}`);
    console.log(`${c.files} files: ${c.reached} reached from ${c.entries} entries (${c.workers} workers), ${c.kept} more of the old list's trees, ${c.fixed} fixed`);
  }
}
