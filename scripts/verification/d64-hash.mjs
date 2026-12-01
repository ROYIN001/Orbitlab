// D-64 (DECISIONS.md:60): a green heavy or six-DOF fleet run stands for another commit only while this hash is the
// same at both. Since the owner's "10.ก" of 2026-12-01 the hash covers the files those runs reach, found by this
// script, in place of the hand-written list of HANDOVER-K2.md §13. It reads the commit's git objects, never the
// working tree, so any commit can be hashed without checking it out. It parses with vite from node_modules (`npm ci`).
// Compare two commits by running it on both from one checkout: the rules are this file's, so a value recorded
// earlier compares only while this file and the parser are unchanged.
//
//   node scripts/verification/d64-hash.mjs [<commit>]               the hash, with the counts (default HEAD)
//   node scripts/verification/d64-hash.mjs <commit> --list          exactly the text that is hashed (`| sha256sum` gives the hash)
//   node scripts/verification/d64-hash.mjs <commit> --why <path>    why a file is in the hash: the chain from an entry
//   node scripts/verification/d64-hash.mjs <commit> --json
//
// The text hashed is one line per file, "<path> <mode> <blob id>", sorted by path, then "node <version>". The files:
//  - every file reached from the entries. The entries are each file under tests/heavy/ and tests/sixdof-fleet/, the
//    two suites' configs (lib.mjs `CONFIGS`), and every worker the app builds: each `new Worker(new URL('<literal>',
//    import.meta.url))` (or SharedWorker) in src/, found as tests/i18n-worker-path.test.ts finds them, and each src/
//    file named `*.worker.*`. The heavy and fleet runs are Node, which has no web Worker, so the job modules run in
//    the test's own thread; the worker entries are kept because the old list held them. Each code file is parsed with
//    the bundler's own parser (vite's `parseAst`, as the i18n test does) and these are followed: imports and
//    re-exports that survive type erasure (`import type` and all-`type` lists do not run and are not followed),
//    `import()`, `require()`, `vi.mock`/`vi.importActual`, `import.meta.glob` (patterns expanded over the commit's
//    files) and `new URL(…, import.meta.url)`. A template literal (`./x/${name}.json`) is expanded as a pattern in
//    which each `${…}` matches any text, `/` included. Queries (`?raw`, `?url`) are dropped and the file itself is
//    hashed. A specifier resolves as Vite resolves it: the file itself, `.js` to `.ts` from TypeScript, then the
//    extensions, then `index`. Package names are not followed: package-lock.json stands for them.
//  - every file of the trees the old list hashed (src/physics, src/data, tests/heavy, tests/sixdof-fleet), reached
//    or not, so the hash changes whenever the old one did, a file mode included;
//  - package-lock.json, package.json (its `type` and what `npm ci` installs), tsconfig.json (read by the transform)
//    and .github/workflows/heavy.yml (the runs themselves);
//  - the Node version, read from heavy.yml's `node-version` pins, which must all agree.
//
// Limits. A file read at run time through a path the parse cannot see (`readFileSync` of a computed path, `fetch` of
// a URL built at run time) is not followed; the W-L measurement found no such read in a file the suites reach
// (reports/W-L-measure-orbit.md §4l). Nor is a `__mocks__` file that a `vi.mock` without a factory would load; no
// file the suites reach calls `vi.mock`. What the parse cannot follow is listed as "not followed" (stderr, and
// `notFollowed` in --json): an `import()`, `new URL` or glob that is not literal, a specifier that resolves to no
// file, a URL of a directory, a worker built in another form (in any file of src/). tests/verification/d64-hash.test.mjs pins that list at HEAD, so a new
// one is looked at. The runners heavy.yml calls (scripts/verification/*.mjs, scripts/audit-heavy/*) decide how a
// run is collected and judged, not what the flights compute, and are not hashed.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CONFIGS as SUITE_CONFIGS, ROOT } from './lib.mjs';
import { globToRegExp } from './select-checks.mjs';

/** The trees and files of the hand-written list (HANDOVER-K2.md §13 until 2026-12-01), kept whole. */
export const OLD_TREES = ['src/physics/', 'src/data/', 'tests/heavy/', 'tests/sixdof-fleet/'];
export const SUITE_DIRS = ['tests/heavy/', 'tests/sixdof-fleet/'];
export const CONFIGS = [SUITE_CONFIGS.heavy, SUITE_CONFIGS['sixdof-fleet']];
export const FIXED = ['package-lock.json', 'package.json', 'tsconfig.json', '.github/workflows/heavy.yml'];
const WORKFLOW = '.github/workflows/heavy.yml';
const CODE = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const EXTENSIONS = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'];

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

/**
 * The edges of one code file: { kind, spec } for a specifier, { kind, pattern } for a template literal, { kind, globs }
 * for import.meta.glob; `unfollowed` holds the source text of what cannot be followed; `workers` the literal URLs of
 * `new Worker(new URL(…))` (null when not in that form).
 */
export function parseFile(parseAst, path, text) {
  const lang = /\.[cm]?ts$/.test(path) ? 'ts' : path.endsWith('.tsx') ? 'tsx' : path.endsWith('.jsx') ? 'jsx' : 'js';
  let ast;
  try { ast = parseAst(text, { lang }); } catch (error) { throw new Error(`${path}: cannot parse: ${error.message}`); }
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
    else if (n.type === 'CallExpression') {
      const callee = n.callee;
      const args = n.arguments ?? [];
      if (callee?.type === 'MemberExpression' && isImportMeta(callee.object) && callee.property?.name === 'glob') {
        const arg = args[0];
        const globs = literal(arg) !== null ? [literal(arg)]
          : isNode(arg) && arg.type === 'ArrayExpression' && arg.elements.every((e) => literal(e) !== null) ? arg.elements.map(literal) : null;
        if (globs) edges.push({ kind: 'glob', globs, text: src(n) }); else unfollowed.push(src(n));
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

/** A URL is exact: no extension or index is tried. */
function resolveUrl(files, from, spec) {
  const clean = spec.replace(/[?#].*$/, '');
  if (!clean.startsWith('.') && !clean.startsWith('/')) return { bare: true };
  const base = clean.startsWith('/') ? posix.normalize(clean.slice(1)) : posix.normalize(posix.join(posix.dirname(from), clean));
  if (files.has(base)) return { path: base };
  return { missing: true, directory: isDirectory(files, base) };
}

const isDirectory = (files, base) => base === '.' || base === '' || [...files.keys()].some((p) => p.startsWith(`${base.replace(/\/$/, '')}/`));
const escapeRe = (s) => s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
function expandPattern(files, from, parts) {
  const head = parts[0];
  if (!head.startsWith('./') && !head.startsWith('../') && !head.startsWith('/')) return null;
  const re = new RegExp(`^${parts.map(escapeRe).join('.*')}$`);
  const dir = posix.dirname(from);
  return [...files.keys()].filter((p) => {
    const relTo = head.startsWith('/') ? `/${p}` : posix.relative(dir, p);
    const spec = relTo.startsWith('.') || relTo.startsWith('/') ? relTo : `./${relTo}`;
    return re.test(spec);
  });
}

function expandGlobs(files, from, globs) {
  const dir = posix.dirname(from);
  const toPath = (g) => (g.startsWith('/') ? posix.normalize(g.slice(1)) : posix.normalize(posix.join(dir, g)));
  const pos = globs.filter((g) => !g.startsWith('!')).map((g) => globToRegExp(toPath(g)));
  const neg = globs.filter((g) => g.startsWith('!')).map((g) => globToRegExp(toPath(g.slice(1))));
  return [...files.keys()].filter((p) => pos.some((re) => re.test(p)) && !neg.some((re) => re.test(p)));
}

// --- the hash -------------------------------------------------------------------------------------------------
/** Parses by blob id and extension: the same content parses the same, whichever commit or path holds it. */
const PARSED = new Map();
const parseKey = (p, files) => `${files.get(p).oid}${posix.extname(p)}`;

/**
 * D-64's hash at `rev` (a commit, or any tree-ish). `env` is passed to every git call (the test reads a scratch
 * object store through it). Returns the hashed text, its SHA-256 and how each file came in.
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
    if (type === 'blob') files.set(rec.slice(tab + 1), { mode, oid });
  }
  for (const f of [...CONFIGS, ...FIXED]) if (!files.has(f)) throw new Error(`${f} is not in ${rev}`);

  const text = new Map();
  const load = (paths) => {
    const need = [...new Set(paths.filter((p) => !text.has(p) && !PARSED.has(parseKey(p, files))).map((p) => files.get(p).oid))];
    const blobs = catBlobs(git, need);
    for (const p of paths) if (!text.has(p) && blobs.has(files.get(p).oid)) text.set(p, blobs.get(files.get(p).oid).toString('utf8'));
  };
  const parse = (p) => {
    const key = parseKey(p, files);
    if (!PARSED.has(key)) PARSED.set(key, parseFile(parseAst, p, text.get(p)));
    return PARSED.get(key);
  };

  // the workers the app builds: the literal URLs of `new Worker(new URL(…))` in src/, and src/ files named *.worker.*
  const notFollowed = [];
  const srcCode = [...files.keys()].filter((p) => p.startsWith('src/') && CODE.test(p));
  load(srcCode);
  const workers = new Set(srcCode.filter((p) => /\.worker\.[^/]+$/.test(p)));
  for (const p of srcCode) {
    if (!PARSED.has(parseKey(p, files)) && !/\b(?:Shared)?Worker\s*\(/.test(text.get(p))) continue;
    const parsed = parse(p);
    if (parsed.workers.includes(null)) notFollowed.push(...parsed.unfollowed.filter((t) => /\bnew\s+(?:\w+\.)?(?:Shared)?Worker\b/.test(t)).map((t) => ({ file: p, text: t, why: 'a worker built in another form' })));
    for (const url of parsed.workers) {
      if (url === null) continue;
      const hit = resolveUrl(files, p, url);
      if (hit.path) workers.add(hit.path);
    }
  }

  const suiteFiles = [...files.keys()].filter((p) => SUITE_DIRS.some((d) => p.startsWith(d)));
  const entries = [...new Set([...suiteFiles, ...CONFIGS, ...[...workers].sort()])];
  const parent = new Map(entries.map((e) => [e, null]));
  let frontier = [...entries];
  while (frontier.length) {
    const code = frontier.filter((p) => CODE.test(p));
    load(code);
    const next = [];
    const reach = (from, to, edge) => {
      if (parent.has(to)) return;
      parent.set(to, { from, text: edge.text });
      next.push(to);
    };
    for (const from of code) {
      const { edges, unfollowed } = parse(from);
      for (const t of unfollowed) if (!notFollowed.some((n) => n.file === from && n.text === t)) notFollowed.push({ file: from, text: t, why: 'not a literal' });
      for (const edge of edges) {
        if (edge.kind === 'glob') {
          for (const to of expandGlobs(files, from, edge.globs)) reach(from, to, edge);
          continue;
        }
        if (edge.pattern) {
          const hits = expandPattern(files, from, edge.pattern);
          if (!hits) notFollowed.push({ file: from, text: edge.text, why: 'pattern not relative' });
          else if (!hits.length) notFollowed.push({ file: from, text: edge.text, why: 'pattern matches no file' });
          else for (const to of hits) reach(from, to, edge);
          continue;
        }
        const hit = edge.kind === 'new URL' ? resolveUrl(files, from, edge.spec) : resolveSpec(files, from, edge.spec);
        if (hit.bare) continue;
        if (hit.path) reach(from, hit.path, edge);
        else notFollowed.push({ file: from, text: edge.text, why: hit.directory ? 'a directory' : 'resolves to no file' });
      }
    }
    frontier = next;
  }

  const reached = new Set(parent.keys());
  const kept = [...files.keys()].filter((p) => !reached.has(p) && OLD_TREES.some((t) => p.startsWith(t)));
  const fixed = FIXED.filter((p) => !reached.has(p));
  const listed = [...new Set([...reached, ...kept, ...fixed])].sort();

  const workflow = text.get(WORKFLOW) ?? catBlobs(git, [files.get(WORKFLOW).oid]).get(files.get(WORKFLOW).oid).toString('utf8');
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
  const result = await d64Hash(args[0] ?? 'HEAD');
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
