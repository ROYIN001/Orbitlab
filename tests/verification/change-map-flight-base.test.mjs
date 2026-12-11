// W-L Task 3, the review's fix round, case R5 (a guard: it passes at its base, c73d6e51).
//
// What it holds: the change map's rule `physics-shared` names, one by one, the files under src/astro/base/ and
// src/orbit/ that the flight imports, and public/data/ falls under `toolchain-and-public`, which selects everything.
// Nothing held that list to the imports: a base file the flight starts importing tomorrow would select no
// physics-wide check. This case walks the static imports from the flight, src/physics/simulation.ts, and from the
// data module its workers import, src/physics/flight-data.ts (type-only imports and re-exports left out, as the
// bundler erases them; a dynamic `import()` is a lazy chunk and is not followed), and asserts that every file it
// reaches under src/astro/, src/orbit/ and public/data/ is selected by a rule whose checks are `physics-shared`'s,
// or by a rule that selects everything. A file under src/data/ (src/data/solar-daily.json among them) is outside
// this case: `physics-shared` names src/data/** whole.
//
// What it does not guard (the orchestrating session's ruling on the review's fix round): the imports of the other
// modules under src/physics/ that are not the flight. The orbital-lifetime tool (src/physics/lifetime-job.ts,
// src/physics/lifetime.worker.ts) imports src/astro/propagate, whose files the `astro-propagate` rule sends to the
// Orbit checks; src/physics/monte-carlo.ts imports src/csv-text.ts. A walk from every file under src/physics/ reaches
// those thirteen files and fails at this case's base; it is not this case.
//
// In the form of change-map.test.mjs's `the astro-propagate rule lists exactly the base files ...` case, with the
// files parsed by the bundler's own parser (`parseAst`, as tests/astro-wl-data-reach.test.ts reads them) so that a
// type-only import is told from a runtime one. No numeric bound: the map either covers the walk or does not. The walk
// is held live by its own count: at the base it reaches the fourteen src/astro/base files the rule names.
//
// The break it was seen to catch: a scratch copy of scripts/verification/change-map.json with
// "src/astro/base/geodesy.ts" dropped from `physics-shared`'s paths, loaded through WL_CHANGE_MAP: this case fails
// naming src/astro/base/geodesy.ts (docs/development/reports/W-L-report.md, the review's fix round, gives the run).
// WL_CHANGE_MAP, when set, names the map file to load in place of the repository's (used for that break only).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseAst } from 'vite';
import { ROOT } from '../../scripts/verification/lib.mjs';
import { inventory, loadMap, matchingRules, selectChecks } from '../../scripts/verification/select-checks.mjs';

const map = process.env.WL_CHANGE_MAP ? loadMap(process.env.WL_CHANGE_MAP) : loadMap();
const inv = inventory();
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
const FLIGHT = ['src/physics/simulation.ts', 'src/physics/flight-data.ts'];

/** The static runtime imports and re-exports of one file: the specifiers that survive type erasure. */
function staticImports(file) {
  const ast = parseAst(readFileSync(`${ROOT}/${file}`, 'utf8'), { lang: file.endsWith('.ts') ? 'ts' : 'js' });
  const out = [];
  for (const stmt of ast.body) {
    const spec = stmt.source && stmt.source.type === 'Literal' ? stmt.source.value : null;
    if (typeof spec !== 'string') continue;
    if (stmt.type === 'ImportDeclaration') {
      if (stmt.importKind === 'type') continue;
      if (stmt.specifiers.length > 0 && stmt.specifiers.every(s => s.type === 'ImportSpecifier' && s.importKind === 'type')) continue;
      out.push(spec);
    } else if (stmt.type === 'ExportNamedDeclaration' || stmt.type === 'ExportAllDeclaration') {
      if (stmt.exportKind === 'type') continue;
      const specs = stmt.specifiers ?? [];
      if (specs.length > 0 && specs.every(s => s.exportKind === 'type')) continue;
      out.push(spec);
    }
  }
  return out;
}

/** A relative specifier to the tracked file it names (an asset with a query, `?raw` or `?url`, is the file itself). */
function resolveSpec(from, spec) {
  const parts = from.split('/').slice(0, -1);
  for (const piece of spec.split('?')[0].split('/')) {
    if (piece === '..') parts.pop();
    else if (piece !== '.') parts.push(piece);
  }
  const base = parts.join('/');
  return [base, `${base}.ts`, `${base}/index.ts`].find(file => tracked.includes(file));
}

test('the files the flight reaches under src/astro, src/orbit and public/data select physics-shared\'s checks (W-L Task 3, review fix R5)', t => {
  const shared = map.rules.find(rule => rule.id === 'physics-shared');
  assert.ok(shared, 'the map has a physics-shared rule');
  for (const file of FLIGHT) assert.ok(tracked.includes(file), `${file} is not tracked`);
  const seen = new Set(FLIGHT);
  const queue = [...FLIGHT];
  while (queue.length) {
    const file = queue.pop();
    if (!/\.(ts|js|mjs)$/.test(file)) continue; // JSON and other assets import nothing
    for (const spec of staticImports(file)) {
      if (!spec.startsWith('.')) continue; // packages are the toolchain's, under package.json
      const target = resolveSpec(file, spec);
      assert.ok(target, `${file}: cannot resolve '${spec}'`);
      if (!seen.has(target)) { seen.add(target); queue.push(target); }
    }
  }
  const reached = [...seen].filter(file => /^(src\/astro\/|src\/orbit\/|public\/data\/)/.test(file)).sort();
  t.diagnostic(`files the flight reaches under src/astro, src/orbit and public/data: ${reached.length}: ${reached.join(', ')}`);
  // the walk is live: it reaches the base the rule names (fourteen files at this case's base)
  assert.ok(reached.filter(file => file.startsWith('src/astro/base/')).length >= 14, 'the walk reaches the astro base');
  const missing = [];
  for (const file of reached) {
    const rules = matchingRules(file, map);
    const covered = rules.some(rule => rule.all || JSON.stringify(rule.checks) === JSON.stringify(shared.checks));
    if (!covered) missing.push(`${file} (rules: ${rules.map(rule => rule.id).join(', ') || 'none'})`);
  }
  assert.deepEqual(missing, [], 'the flight reaches files whose change selects none of physics-shared\'s checks');
  // and each such file alone selects through a rule, not the full-set fallback
  for (const file of reached) assert.deepEqual(selectChecks([file], { map, inv }).fallbackFiles, [], `${file} falls back`);
});
