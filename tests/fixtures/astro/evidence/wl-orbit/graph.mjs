// W-L measurement 4l: which files the heavy and six-DOF fleet suites and the twelve worker entries run,
// against the paths D-64's hash covers (HANDOVER-K2.md §13). Read-only. Usage, from the repository root:
//   node tests/fixtures/astro/evidence/wl-orbit/graph.mjs [--all]
// The graph is a parse by regular expressions, as the W-L inventory's was, with these differences: it starts
// from every file under tests/heavy and tests/sixdof-fleet and the two suites' configs, as well as the worker
// entries; it follows tests/** helpers, JSON and `?raw`/`?url` imports as files; it lists `readFileSync`,
// `new URL(…, import.meta.url)` and `fs` reads of literal paths found in reached test files; type-only imports
// (`import type`, or a specifier list that is all `type`) are not followed. Bare specifiers (packages) are not
// followed: package-lock.json is hashed. Output: each reached file D-64 does not cover, grouped, with the
// shortest import chain from an entry.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = process.cwd();
const all = process.argv.includes('--all');
const rel = (p) => relative(root, p).split(sep).join('/');
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

const WORKERS = [
  'src/design/requirement-trades.worker.ts', 'src/lessons/recheck.worker.ts', 'src/orbit/lifetime-altitude.worker.ts',
  'src/orbit/reentry.worker.ts', 'src/orbit/screening.worker.ts', 'src/physics/attitude-tune.worker.ts',
  'src/physics/lifetime.worker.ts', 'src/physics/monte-carlo.worker.ts', 'src/physics/tune.worker.ts',
  'src/session/flight.worker.ts', 'src/ui/build/ratings.worker.ts', 'src/ui/build/readiness.worker.ts',
];
const HASHED_TREES = ['src/physics/', 'src/data/', 'tests/heavy/', 'tests/sixdof-fleet/'];
const HASHED_FILES = new Set(['package-lock.json', ...WORKERS]);
const covered = (p) => HASHED_FILES.has(p) || HASHED_TREES.some((t) => p.startsWith(t));

const entries = [
  ...walk(join(root, 'tests/heavy')), ...walk(join(root, 'tests/sixdof-fleet')),
  join(root, 'vitest.heavy.config.ts'), join(root, 'vitest.sixdof-fleet.config.ts'),
  ...WORKERS.map((w) => join(root, w)),
].filter((p) => /\.(ts|mts|js|mjs)$/.test(p));

function resolveSpec(from, spec) {
  const clean = spec.replace(/\?.*$/, '');
  const base = resolve(dirname(from), clean);
  const tries = [base, `${base}.ts`, `${base}.mts`, base.replace(/\.js$/, '.ts'), base.replace(/\.mjs$/, '.mts'), join(base, 'index.ts')];
  return tries.find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

const RE = [
  /(?:^|[\s;])import\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]/g,
  /(?:^|[\s;])export\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]/g,
];
const SIDE = /(?:^|[\s;])import\s*['"]([^'"]+)['"]/g;
const DYN = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
const URLRE = /new\s+URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g;
const READ = /(?:readFileSync|readFile|existsSync)\(\s*(?:join|resolve)?\(?\s*([^)]*?)\)/g;

function specs(file) {
  if (!/\.(ts|mts|js|mjs)$/.test(file)) return { run: [], types: [], reads: [] };
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const run = [], types = [], reads = [];
  for (const re of RE) for (const m of src.matchAll(re)) {
    const typeOnly = !!m[1] || (/^\{[^}]*\}$/.test(m[2].trim()) && m[2].replace(/[{}]/g, '').split(',').map((s) => s.trim()).filter(Boolean).every((s) => s.startsWith('type ')));
    (typeOnly ? types : run).push(m[3]);
  }
  for (const re of [SIDE, DYN, URLRE]) for (const m of src.matchAll(re)) run.push(m[1]);
  for (const m of src.matchAll(READ)) reads.push(m[1].replace(/\s+/g, ' ').slice(0, 140));
  return { run: run.filter((s) => s.startsWith('.')), types: types.filter((s) => s.startsWith('.')), reads };
}

const parent = new Map();
const queue = [];
for (const e of entries) { parent.set(e, null); queue.push(e); }
const typeOnly = new Map();
const readsBy = new Map();
while (queue.length) {
  const f = queue.shift();
  const { run, types, reads } = specs(f);
  if (reads.length && rel(f).startsWith('tests/')) readsBy.set(rel(f), reads);
  for (const s of run) {
    const t = resolveSpec(f, s);
    if (!t) { console.log(`unresolved: ${rel(f)} -> ${s}`); continue; }
    if (!parent.has(t)) { parent.set(t, f); queue.push(t); }
  }
  for (const s of types) { const t = resolveSpec(f, s); if (t && !typeOnly.has(t)) typeOnly.set(t, f); }
}
const chain = (f) => { const c = []; for (let x = f; x; x = parent.get(x)) c.unshift(rel(x)); return c.join(' → '); };

const reached = [...parent.keys()].map(rel).sort();
const outside = reached.filter((p) => !covered(p));
const group = (p) => {
  const parts = p.split('/');
  if (parts[0] === 'src' && parts.length > 2) return parts.slice(0, parts[1] === 'astro' ? 3 : 2).join('/');
  if (parts[0] === 'tests' && parts.length > 2) return parts.slice(0, 2).join('/');
  return p.includes('/') ? `${parts[0]}/ (top level)` : p;
};
const groups = new Map();
for (const p of outside) { if (!groups.has(group(p))) groups.set(group(p), []); groups.get(group(p)).push(p); }

console.log(`entries ${entries.length}; files reached at runtime ${reached.length}; covered by the hash ${reached.length - outside.length}; not covered ${outside.length}`);
console.log('\ngroup | files | first file | shortest chain to it');
for (const [g, files] of [...groups].sort()) {
  const best = files.map((p) => [p, chain(join(root, p))]).sort((a, b) => a[1].split(' → ').length - b[1].split(' → ').length)[0];
  console.log(`${g} | ${files.length} | ${best[0]} | ${best[1]}`);
}
// per entry: the set of files it reaches (BFS from that entry alone), so each group can say which entries reach it
const edges = new Map();
for (const f of parent.keys()) edges.set(f, specs(f).run.map((s) => resolveSpec(f, s)).filter(Boolean));
const reachOf = (e) => { const seen = new Set([e]); const q = [e]; while (q.length) for (const t of edges.get(q.shift()) ?? []) if (!seen.has(t)) { seen.add(t); q.push(t); } return seen; };
const perEntry = entries.map((e) => [rel(e), new Set([...reachOf(e)].map(rel))]);
// the shortest chain to each group from a test file (heavy, fleet, configs) alone
const fromTests = new Map();
{ const q = []; for (const e of entries) if (!e.includes(`${sep}src${sep}`)) { fromTests.set(e, null); q.push(e); }
  while (q.length) { const f = q.shift(); for (const t of edges.get(f) ?? []) if (!fromTests.has(t)) { fromTests.set(t, f); q.push(t); } } }
const testChain = (f) => { if (!fromTests.has(f)) return '-'; const c = []; for (let x = f; x; x = fromTests.get(x)) c.unshift(rel(x)); return c.join(' → '); };
console.log('\ngroup | shortest chain from a heavy or fleet test file (- where only a worker entry reaches it)');
for (const [g, files] of [...groups].sort()) {
  const cs = files.map((p) => testChain(join(root, p))).filter((c) => c !== '-').sort((a, b) => a.split(' → ').length - b.split(' → ').length);
  console.log(`${g} | ${cs[0] ?? '-'}`);
}
console.log('\nwhich entries reach each group: heavy files, fleet files, worker entries');
for (const [g, files] of [...groups].sort()) {
  const by = perEntry.filter(([, set]) => files.some((p) => set.has(p))).map(([e]) => e);
  const heavy = by.filter((e) => e.startsWith('tests/heavy/')), fleet = by.filter((e) => e.startsWith('tests/sixdof-fleet/'));
  const workers = by.filter((e) => e.startsWith('src/'));
  console.log(`${g}: ${heavy.length} heavy (${heavy.map((e) => e.replace('tests/heavy/', '')).join(', ')}); ${fleet.length} fleet; workers: ${workers.map((e) => e.split('/').pop()).join(', ') || '-'}`);
}
console.log('\nimports from a hashed file into a file the hash does not cover (where a hashed tree depends on an unhashed one)');
for (const [f, ts] of edges) {
  const fr = rel(f);
  if (!covered(fr) || fr.startsWith('tests/')) continue;
  for (const t of ts) if (!covered(rel(t))) console.log(`${fr} → ${rel(t)}`);
}
console.log('\nfleet test files and the files outside the hash each reaches directly or through tests/*');
for (const [e, set] of perEntry) if (e.startsWith('tests/sixdof-fleet/')) console.log(`${e}: ${[...set].filter((p) => !covered(p)).join(', ') || '-'}`);
// --chain <entry> <path prefix>: the shortest chain from one entry to the nearest file under the prefix
const ci = process.argv.indexOf('--chain');
if (ci > 0) {
  const from = join(root, process.argv[ci + 1]), prefix = process.argv[ci + 2];
  const par = new Map([[from, null]]); const q = [from]; let hit = null;
  while (q.length && !hit) { const f = q.shift(); for (const t of edges.get(f) ?? []) if (!par.has(t)) { par.set(t, f); if (rel(t).startsWith(prefix)) { hit = t; break; } q.push(t); } }
  const c = []; for (let x = hit; x; x = par.get(x)) c.unshift(rel(x));
  console.log(`\nchain ${process.argv[ci + 1]} → ${prefix}: ${hit ? c.join(' → ') : 'not reached'}`);
}
if (all) { console.log('\nall files not covered, with chains'); for (const p of outside) console.log(`${p}: ${chain(join(root, p))}`); }
console.log('\nliteral file reads in reached test files (not followed; listed for reading by hand)');
for (const [f, r] of readsBy) console.log(`${f}: ${r.join(' | ')}`);
