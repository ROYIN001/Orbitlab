/**
 * W-L Task 3, the review's fix round, case R4: whoever flies on the main thread when its worker cannot be had loads
 * the flight's data first. The flight's data (src/physics/flight-data.ts) is a lazy chunk for the page
 * (tests/astro-wl-data-reach.test.ts holds that src/main.ts's static graph does not reach it). A module that
 * constructs a flying worker (one whose entry's static graph reaches src/physics/simulation.ts) and falls back to
 * flying inline when the worker cannot be had must load that chunk before it flies, or the inline run flies the
 * table's stand-in data: src/ui/build/ratings-job.ts and src/lessons/recheck-job.ts `import()` it before their
 * inline run; src/ui/build/readiness-job.ts does not.
 *
 * The case: every module under src/ that constructs a flying worker contains a dynamic `import()` that resolves to
 * src/physics/flight-data.ts, or its static graph reaches a module that does (src/session/session.ts's
 * `loadFlightData` is one; src/main.ts reaches it). No numeric bound: each module either loads the data or does not.
 *
 * In the form of tests/astro-wl-data-reach.test.ts: the files are parsed with the bundler's own parser (`parseAst`),
 * the workers found as the app constructs them (`new Worker(new URL('<literal>', import.meta.url))`), and a static
 * graph is the static imports and re-exports that survive type erasure.
 *
 * Today (c73d6e51) it finds six modules: src/lessons/recheck-job.ts, src/session/session.ts and
 * src/ui/build/ratings-job.ts pass (each holds the `import()` itself); src/ui/build/readiness-job.ts fails, as the
 * review found, and so do src/physics/monte-carlo-job.ts and src/physics/tune-job.ts, which the brief did not expect.
 * Those two have no inline run (a worker that cannot be had fails the set or the tuning; nothing flies on the main
 * thread), but the case holds every constructor of a flying worker as the brief words it, and is kept as it is: the
 * report (docs/development/reports/W-L-report.md, the review's fix round) leaves the ruling on them to the
 * orchestrating session. It passes once each of the three loads the data by `import()` (or the case is narrowed).
 */
import { describe, expect, it } from 'vitest';
import { parseAst } from 'vite';

// node's modules by dynamic import, as tests/astro-wl-data-reach.test.ts loads them (no @types/node here)
interface FsModule {
  readFileSync(path: string, encoding: 'utf8'): string;
  readdirSync(path: string): string[];
  existsSync(path: string): boolean;
  statSync(path: string): { isDirectory(): boolean; isFile(): boolean };
}
interface PathModule {
  dirname(path: string): string;
  join(...parts: string[]): string;
  relative(from: string, to: string): string;
  resolve(...parts: string[]): string;
}
interface UrlModule {
  fileURLToPath(url: string | URL): string;
}
const load = (id: string): Promise<unknown> => import(/* @vite-ignore */ id);
const { readFileSync, existsSync, readdirSync, statSync } = (await load('node:fs')) as FsModule;
const { dirname, join, relative, resolve } = (await load('node:path')) as PathModule;
const { fileURLToPath } = (await load('node:url')) as UrlModule;

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
const rel = (f: string): string => relative(ROOT, f);
const SIMULATION = join(SRC, 'physics/simulation.ts');
const FLIGHT_DATA = join(SRC, 'physics/flight-data.ts');

type Node = { type: string; [key: string]: unknown };
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && typeof (v as Node).type === 'string';

function walkNodes(node: unknown, visit: (n: Node) => void): void {
  if (Array.isArray(node)) { for (const item of node) walkNodes(item, visit); return; }
  if (!isNode(node)) return;
  visit(node);
  for (const [key, value] of Object.entries(node)) if (key !== 'type' && typeof value === 'object') walkNodes(value, visit);
}

const literal = (n: unknown): string | null => (isNode(n) && n.type === 'Literal' && typeof n.value === 'string' ? n.value : null);
const isImportMeta = (n: unknown): boolean => isNode(n) && n.type === 'MetaProperty' && (n.meta as Node).name === 'import' && (n.property as Node).name === 'meta';

interface Parsed {
  /** specifiers of static imports and re-exports that survive type erasure */
  imports: string[];
  /** specifiers of dynamic `import('<literal>')` expressions */
  dynamic: string[];
  /** `new Worker(...)` / `new SharedWorker(...)`: the literal URL when in the `new URL('<literal>', import.meta.url)` form, else null */
  workers: (string | null)[];
}

const parsedCache = new Map<string, Parsed>();
function parse(file: string): Parsed {
  const cached = parsedCache.get(file);
  if (cached) return cached;
  const text = readFileSync(file, 'utf8');
  const ast = parseAst(text, { lang: file.endsWith('.ts') ? 'ts' : 'js' }) as unknown as { body: Node[] };
  const out: Parsed = { imports: [], dynamic: [], workers: [] };
  for (const stmt of ast.body) {
    const spec = literal(stmt.source);
    if (spec === null) continue;
    if (stmt.type === 'ImportDeclaration') {
      if (stmt.importKind === 'type') continue;
      const specs = stmt.specifiers as Node[];
      if (specs.length > 0 && specs.every((s) => s.type === 'ImportSpecifier' && s.importKind === 'type')) continue;
      out.imports.push(spec);
    } else if (stmt.type === 'ExportNamedDeclaration' || stmt.type === 'ExportAllDeclaration') {
      if (stmt.exportKind === 'type') continue;
      const specs = (stmt.specifiers as Node[] | undefined) ?? [];
      if (specs.length > 0 && specs.every((s) => s.exportKind === 'type')) continue;
      out.imports.push(spec);
    }
  }
  walkNodes(ast.body, (n) => {
    if (n.type === 'ImportExpression') {
      const spec = literal(n.source);
      if (spec !== null) out.dynamic.push(spec);
      return;
    }
    if (n.type !== 'NewExpression') return;
    const callee = n.callee as Node;
    const name = callee.type === 'Identifier' ? callee.name : callee.type === 'MemberExpression' ? (callee.property as Node).name : null;
    if (name !== 'Worker' && name !== 'SharedWorker') return;
    const url = (n.arguments as Node[])[0];
    const args = isNode(url) && url.type === 'NewExpression' && (url.callee as Node).name === 'URL' ? (url.arguments as Node[]) : [];
    const meta = args[1];
    const metaUrl = isNode(meta) && meta.type === 'MemberExpression' && isImportMeta(meta.object) && (meta.property as Node).name === 'url';
    out.workers.push(metaUrl ? literal(args[0]) : null);
  });
  parsedCache.set(file, out);
  return out;
}

function walkDir(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walkDir(p) : [p];
  });
}
const CODE = /\.(ts|js|mjs)$/;
const SOURCES = walkDir(SRC).filter((f) => CODE.test(f)).sort();

function resolveImport(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null; // packages: the flight's data is not there
  // an asset imported with a query (`?url`, `?raw`) is a file, not a module: it imports nothing
  const base = resolve(dirname(from), spec.split('?')[0]);
  for (const p of [base, `${base}.ts`, join(base, 'index.ts')]) if (existsSync(p) && statSync(p).isFile()) return p;
  throw new Error(`${rel(from)}: cannot resolve ${spec}`);
}

/** Every file an entry reaches through static runtime imports. */
function staticGraph(entry: string): Set<string> {
  const seen = new Set<string>([entry]);
  const queue = [entry];
  while (queue.length) {
    const file = queue.shift()!;
    if (!CODE.test(file)) continue; // JSON and other assets import nothing
    for (const spec of parse(file).imports) {
      const dep = resolveImport(file, spec);
      if (!dep || seen.has(dep)) continue;
      seen.add(dep);
      queue.push(dep);
    }
  }
  return seen;
}

/** Whether a module itself holds an `import()` that resolves to the flight's data. */
const loadsData = (file: string): boolean =>
  CODE.test(file) && parse(file).dynamic.some((spec) => spec.startsWith('.') && resolveImport(file, spec) === FLIGHT_DATA);

describe('astro-wl: the data\'s reach, inline (W-L Task 3, review fix R4)', () => {
  /** each module that constructs a flying worker, with that worker's entry */
  const constructors = SOURCES.flatMap((file) => parse(file).workers
    .filter((url): url is string => url !== null)
    .map((url) => ({ module: file, entry: resolve(dirname(file), url) }))
    .filter(({ entry }) => staticGraph(entry).has(SIMULATION)));
  const modules = [...new Set(constructors.map((c) => c.module))].sort();

  it('finds the modules that construct a flying worker: the three with an inline run among them', () => {
    expect(modules.map(rel)).toEqual(expect.arrayContaining(['src/lessons/recheck-job.ts', 'src/ui/build/ratings-job.ts', 'src/ui/build/readiness-job.ts']));
  });

  it('each of them loads the flight\'s data by `import()`, itself or through a module its static graph reaches', () => {
    const verdicts = modules.map((m) => {
      const own = loadsData(m);
      const through = own ? null : [...staticGraph(m)].find(loadsData) ?? null;
      return { module: rel(m), loads: own ? 'itself' : through ? `through ${rel(through)}` : 'no' };
    });
    console.info(`modules that construct a flying worker:\n${verdicts.map((v) => `  ${v.module}: ${v.loads}`).join('\n')}`);
    expect(verdicts.filter((v) => v.loads === 'no').map((v) => v.module)).toEqual([]);
  });
});
