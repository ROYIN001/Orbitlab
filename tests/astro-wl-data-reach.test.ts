/**
 * The data's reach (plan S20-WL, Task 1, group (a)'s check commit; the interface, src/physics/flight-data.ts): the
 * flight's data (the Earth-orientation table's record, the measured and forecast solar indices of
 * src/data/solar-daily.json and public/data/space-weather.json) is imported where a flight is flown, and nowhere the
 * page's start load reaches:
 *   - each worker entry whose static graph reaches src/physics/simulation.ts reaches src/physics/flight-data.ts
 *     statically (the six the interface names by name, and any other this walk finds);
 *   - src/main.ts's static graph does not reach it (the page's own flights import it dynamically, a lazy chunk);
 *   - every test and script setup the interface names reaches it (Task 1's review, ruling 1): the setup list
 *     (`test.setupFiles`) of vite.config.ts, vitest.heavy.config.ts, vitest.sixdof-fleet.config.ts,
 *     scripts/validation-vitest.config.ts and scripts/audit-stage1/vitest.config.ts names a file whose static graph
 *     reaches flight-data.ts, and tests/recheck-fixture-build.ts's static graph reaches it, so that
 *     scripts/recheck-fixtures.ts records with the data the tests read.
 * In the form of tests/i18n-worker-path.test.ts: the files are parsed with the bundler's own parser (`parseAst`), the
 * workers found as the app constructs them (`new Worker(new URL('<literal>', import.meta.url))`), and a static graph is
 * the static imports and re-exports that survive type erasure (an `import()` is a lazy chunk, not the start load).
 * It fails today: nothing imports flight-data.ts, which does not exist yet, and of the five configs only vite.config.ts
 * has a setup list.
 */
import { describe, expect, it } from 'vitest';
import { parseAst } from 'vite';

// node's modules by dynamic import, as tests/i18n-worker-path.test.ts loads them (no @types/node here)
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
const MAIN = join(SRC, 'main.ts');
/** The configs whose setup lists import the flight's data, and the fixture builder (the interface, "Who imports it"). */
const CONFIGS = [
  'vite.config.ts', 'vitest.heavy.config.ts', 'vitest.sixdof-fleet.config.ts', 'scripts/validation-vitest.config.ts',
  'scripts/audit-stage1/vitest.config.ts',
];
const FIXTURE_BUILD = join(ROOT, 'tests/recheck-fixture-build.ts');
/** The flying worker entries the interface names (group (a), "Who imports it"). */
const NAMED = [
  'src/lessons/recheck.worker.ts', 'src/physics/monte-carlo.worker.ts', 'src/physics/tune.worker.ts', 'src/session/flight.worker.ts',
  'src/ui/build/ratings.worker.ts', 'src/ui/build/readiness.worker.ts',
];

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
  /** `new Worker(...)` / `new SharedWorker(...)`: the literal URL when in the `new URL('<literal>', import.meta.url)` form, else null */
  workers: (string | null)[];
}

const parsedCache = new Map<string, Parsed>();
function parse(file: string): Parsed {
  const cached = parsedCache.get(file);
  if (cached) return cached;
  const text = readFileSync(file, 'utf8');
  const ast = parseAst(text, { lang: file.endsWith('.ts') ? 'ts' : 'js' }) as unknown as { body: Node[] };
  const out: Parsed = { imports: [], workers: [] };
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

/** The worker entries the app constructs. */
function workerEntries(): string[] {
  const out = new Set<string>();
  for (const file of SOURCES) for (const url of parse(file).workers) if (url) out.add(resolve(dirname(file), url));
  return [...out].sort();
}

/** Every file an entry reaches through static runtime imports (the start load of a page, the whole of a worker's chunk). */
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

const keyIs = (n: unknown, name: string): boolean => isNode(n) && ((n.type === 'Identifier' && n.name === name) || literal(n) === name);

/**
 * A config's setup list, read from its source: the `setupFiles` of its `test` object, a string or an array of strings
 * (an entry that is not a string literal is kept as null, which no file matches). null when the config has none.
 */
function setupList(config: string): (string | null)[] | null {
  const ast = parseAst(readFileSync(join(ROOT, config), 'utf8'), { lang: 'ts' }) as unknown as { body: Node[] };
  let found: (string | null)[] | null = null;
  walkNodes(ast.body, (n) => {
    if (n.type !== 'Property' || !keyIs(n.key, 'test') || !isNode(n.value) || n.value.type !== 'ObjectExpression') return;
    for (const p of n.value.properties as Node[]) {
      if (p.type !== 'Property' || !keyIs(p.key, 'setupFiles')) continue;
      const v = p.value as Node;
      found = v.type === 'ArrayExpression' ? (v.elements as unknown[]).map(literal) : [literal(v)];
    }
  });
  return found;
}

/** A setup file as vitest finds it, relative to the repository root (the folder every config is run from). */
function setupFile(path: string): string | null {
  const base = resolve(ROOT, path);
  for (const p of [base, `${base}.ts`, join(base, 'index.ts')]) if (existsSync(p) && statSync(p).isFile()) return p;
  return null;
}

describe('astro-wl: the data\'s reach', () => {
  const entries = workerEntries();
  const flying = entries.filter((e) => staticGraph(e).has(SIMULATION));

  it('finds the flying workers: every worker entry whose static graph reaches simulation.ts, the six named among them', () => {
    // every worker is found in the form the walk reads (tests/i18n-worker-path.test.ts holds that no other form exists)
    expect(entries.length).toBeGreaterThanOrEqual(12);
    expect(flying.map(rel)).toEqual(expect.arrayContaining(NAMED));
  });

  it('each flying worker reaches src/physics/flight-data.ts statically', () => {
    const without = flying.filter((e) => !staticGraph(e).has(FLIGHT_DATA)).map(rel);
    expect(existsSync(FLIGHT_DATA)).toBe(true);
    expect(without).toEqual([]);
  });

  it('src/main.ts\'s static graph does not reach it', () => {
    const page = staticGraph(MAIN);
    // the page flies its verdict probes and plans (at TABLE_DATA, the interface), so it reaches the simulation
    expect(page.has(SIMULATION)).toBe(true);
    expect(page.has(FLIGHT_DATA)).toBe(false);
  });

  it('every test and script setup reaches it: the five configs\' setup lists and tests/recheck-fixture-build.ts', () => {
    expect(existsSync(FLIGHT_DATA)).toBe(true);
    const misses: string[] = [];
    for (const config of CONFIGS) {
      const list = setupList(config);
      if (list === null || list.length === 0) { misses.push(`${config}: no setup list`); continue; }
      const reaching = list.filter((f) => {
        const file = f === null ? null : setupFile(f);
        return file !== null && staticGraph(file).has(FLIGHT_DATA);
      });
      if (reaching.length === 0) misses.push(`${config}: no setup file of ${JSON.stringify(list)} reaches src/physics/flight-data.ts`);
    }
    if (!staticGraph(FIXTURE_BUILD).has(FLIGHT_DATA)) misses.push('tests/recheck-fixture-build.ts does not reach src/physics/flight-data.ts');
    expect(misses).toEqual([]);
  });
});
