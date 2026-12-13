/**
 * The browser's time of W-L's flights (plan S20-WL, Task 3, "Then", item 2, "A browser worker"), in the form of W-O's
 * ../wo-time/time-c02.mjs: a production build of the tree, the page started on it, and each of the three placement
 * flights (src/lessons/assessment/flights.ts, `DATASET_SPECS`) and the fleet's `pslvxl/sso/50` (its configuration as
 * tests/fleet-harness.ts's `flyCase` builds it) posted to the flight worker (src/session/flight.worker.ts, as built:
 * dist/assets/flight.worker-*.js) as the app posts them: `start`, then `fastForward` to a flight time of 6,000 s
 * (src/session/protocol.ts:28). The time is from the post of `start`, right after the worker is made, to the reply that
 * says the fast-forward is done (`fastForwardDone`), `performance.now()` in the page; it includes the worker's module
 * load (which builds the flight's data once in W-L). Three runs, each flight in a new worker, the median per flight.
 *
 *   npx vite build                                                       # in the checkout of the commit to measure
 *   node tests/fixtures/astro/evidence/wl-time/worker.mjs <out.json>     # from that checkout
 *
 * The configurations are built in Node from the tree's own sources (Vite's server-side module loader on the checkout),
 * so the base commit and the head each post their own; they cross to the page and the worker by structured clone, as
 * the app's do. The build is served under /Orbitlab/ by tests/browser/serve.mjs, in the repository's Playwright Chromium
 * (tests/browser/harness.mjs). Evidence, not a test: nothing reads it and no bound is set on the time; it prints each
 * run and the medians.
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { launchBrowser } from '../../../../browser/harness.mjs';
import { serve } from '../../../../browser/serve.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
const RUNS = 3;
const TARGET = 6000;
const RUN_TIMEOUT_MS = 20 * 60_000;

/** The four flights' configurations, from the tree's own modules. */
async function configurations() {
  const vite = await createServer({ root: ROOT, configFile: false, logLevel: 'error', appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { DATASET_SPECS } = await vite.ssrLoadModule('/src/lessons/assessment/flights.ts');
    const h = await vite.ssrLoadModule('/tests/fleet-harness.ts');
    const { DEFAULT_GUIDANCE, DEFAULT_FAILURE, guidanceForVehicle } = await vite.ssrLoadModule('/src/physics/defaults.ts');
    const { orbitById } = await vite.ssrLoadModule('/src/data/orbits.ts');
    const { siteById } = await vite.ssrLoadModule('/src/data/sites.ts');
    const { VEHICLES } = await vite.ssrLoadModule('/src/data/vehicles.ts');
    const { launchWindows } = await vite.ssrLoadModule('/src/physics/mission.ts');
    const flights = Object.entries(DATASET_SPECS).map(([id, spec]) => ({ name: `placement:${id}`, cfg: spec.cfg() }));
    // flyCase's configuration (tests/fleet-harness.ts), point mass
    const c = h.allCases().find((x) => h.caseKey(x) === 'pslvxl/sso/50');
    const spec = VEHICLES.find((v) => v.id === c.vehicle);
    const orbit = orbitById(c.orbit);
    const window = orbit.raanMode === 'free' ? undefined : launchWindows(orbit, siteById(c.site), h.LAUNCH_TIME, 1)[0];
    flights.push({ name: 'fleet:pslvxl/sso/50', cfg: {
      vehicleId: c.vehicle, satelliteId: 'cubesats', siteId: c.site, orbit,
      launchTime: window?.time ?? h.LAUNCH_TIME,
      guidance: guidanceForVehicle(spec, DEFAULT_GUIDANCE, undefined),
      guidanceResolved: true,
      failure: { ...DEFAULT_FAILURE }, boosterRecovery: false, payloadMassOverride: c.mass,
    } });
    return JSON.parse(JSON.stringify(flights, (k, v) => (k === 'launchTime' ? { __date: new Date(v).getTime() } : v)));
  } finally {
    await vite.close();
  }
}

/** Runs in the page: each flight in a new worker, `runs` times. */
async function inPage({ workerUrl, flights, runs, target, timeoutMs }) {
  const revive = (o) => JSON.parse(JSON.stringify(o), (_k, v) => (v && typeof v === 'object' && '__date' in v ? new Date(v.__date) : v));
  const results = [];
  for (let k = 0; k < runs; k++) {
    for (const f of flights) {
      const cfg = revive(f.cfg);
      results.push(await new Promise((done) => {
        const worker = new Worker(workerUrl, { type: 'module' });
        let started = 0, coldMs = 0, deltas = 0, stage = 0;
        const timer = setTimeout(() => { worker.terminate(); done({ name: f.name, run: k + 1, failure: `no answer within ${timeoutMs / 1000} s` }); }, timeoutMs);
        const finish = (r) => { clearTimeout(timer); worker.terminate(); done({ name: f.name, run: k + 1, ...r }); };
        worker.onerror = (e) => finish({ failure: `worker error: ${e.message || '(none)'}` });
        worker.onmessage = (e) => {
          const m = e.data;
          if (m.type === 'error') { finish({ failure: `a reply of type error: ${m.message}` }); return; }
          if (m.type !== 'delta') return;
          deltas++;
          if (stage === 0) {
            coldMs = performance.now() - started; stage = 1;
            worker.postMessage({ type: 'fastForward', session: 1, id: 1, target });
            return;
          }
          if (m.fastForwardDone && m.ack === 1) {
            const live = m.delta.state ?? m.delta.live;
            finish({ ms: performance.now() - started, coldMs, deltas, clock: live?.t ?? null, events: m.delta.events.length });
          }
        };
        started = performance.now();
        worker.postMessage({ type: 'start', session: 1, cfg });
      }));
    }
  }
  return results;
}

async function main([outArg]) {
  if (!outArg) {
    console.error('usage: node tests/fixtures/astro/evidence/wl-time/worker.mjs <out.json>   (after npx vite build, from the checkout to measure)');
    return false;
  }
  const dist = join(ROOT, 'dist');
  const worker = readdirSync(join(dist, 'assets')).filter((f) => /^flight\.worker-.*\.js$/.test(f));
  if (worker.length !== 1) throw new Error(`expected one dist/assets/flight.worker-*.js, found ${worker.length} (run npx vite build first)`);
  const flights = await configurations();
  const server = await serve({ root: dist });
  const browser = await launchBrowser();
  const out = { commit: execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim(), target: TARGET, runs: RUNS,
    browser: browser.version(), node: process.version, worker: worker[0], flights: flights.map((f) => f.name), results: [] };
  let ok = true;
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(e.message));
    const res = await page.goto(`${server.url}manifest.webmanifest`, { waitUntil: 'load' });
    if (!res?.ok()) throw new Error(`manifest.webmanifest: HTTP ${res?.status()}`);
    out.results = await page.evaluate(inPage, { workerUrl: `${server.url}assets/${worker[0]}`, flights, runs: RUNS, target: TARGET, timeoutMs: RUN_TIMEOUT_MS });
    out.consoleErrors = consoleErrors;
    await context.close();
    for (const r of out.results) {
      if (r.failure) { ok = false; console.log(`FAIL ${r.name} run ${r.run}: ${r.failure}`); continue; }
      console.log(`ok   ${r.name} run ${r.run}: ${(r.ms / 1000).toFixed(3)} s from start to the fast-forward's end (first reply ${(r.coldMs / 1000).toFixed(3)} s), clock ${r.clock}, ${r.deltas} replies`);
    }
    out.medianMs = {};
    for (const name of out.flights) {
      const times = out.results.filter((r) => r.name === name && !r.failure).map((r) => r.ms).sort((a, b) => a - b);
      if (times.length === RUNS) out.medianMs[name] = times[(RUNS - 1) / 2];
      console.log(`median ${name}: ${times.length === RUNS ? (out.medianMs[name] / 1000).toFixed(3) : '-'} s of ${times.length}`);
    }
    if (consoleErrors.length) console.log(`console errors: ${consoleErrors.join(' | ')}`);
  } finally {
    await browser.close();
    await server.close();
  }
  out.ok = ok;
  writeFileSync(resolve(outArg), `${JSON.stringify(out, null, 2)}\n`);
  return ok;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit((await main(process.argv.slice(2))) ? 0 : 1);
}
