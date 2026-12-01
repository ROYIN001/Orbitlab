/**
 * The time of case C02 in the lifetime worker (plan S20-WO, section 7, Task 3, item 6): the lifetime window with
 * Cowell chosen, all six forces, 600 samples, 25 years, the NAPA-2 craft, the window's measured activity
 * (tests/fixtures/astro/evidence/wo-lifetimes/cases.mjs, case C02), posted to `src/physics/lifetime.worker.ts` as
 * the app posts it, and the time from the post to the answer.
 *
 *   node tests/fixtures/astro/evidence/wo-time/time-c02.mjs <URL of the development server> <out.json> [--tolerance 1e-9]
 *
 * Evidence, not a test: nothing reads it and no bound is set on the time. It follows tests/browser/t1/first-load.mjs's
 * URL mode: the development server of `npx vite` (started by hand, in the checkout of the commit to measure) is opened in
 * the repository's Playwright Chromium, in one page, and the worker is started from its source,
 * `new Worker('<URL>src/physics/lifetime.worker.ts', { type: 'module' })`.
 *
 * The request is built in the page from the sources the development server serves, as cases.mjs builds C02:
 * a circular 300 km orbit at 51.6 degrees, 2026-09-21, ALL six forces, the NAPA-2 craft of tests/d07-lifetime-altitude.test.ts
 * (10 kg, a tumbling 0.2 x 0.1 x 0.3405 m box, C_D 2.2, C_R 1.3), the measured Sun of the bundled history and the space-weather
 * snapshot (`measuredActivity`, expected side), method 'cowell', 25 years, 600 samples. `--tolerance` adds the `tolerance` of
 * the request: the base commit's app sends 1e-9 (pass `--tolerance 1e-9` there); the head's sends none (the default here).
 * The activity series crosses to the worker as plain arrays, as the lifetime window posts it.
 *
 * Three runs in one page. Each starts a new worker, posts a one-day request first (so the worker's modules are loaded and the
 * development server's first transform is not in the time), then posts C02 and records the time from that post to the
 * answer, `performance.now()` in the page. The cold figure (start of the worker to the one-day answer) is recorded too.
 * Prints each run and the median; no digest is checked (the lifetime and the steps are recorded for information).
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../../../../browser/harness.mjs';

const RUNS = 3;
const RUN_TIMEOUT_MS = 20 * 60_000;

/** Runs in the page: build C02, then time it in a new worker, `runs` times. */
async function inPage({ base, tolerance, runs, timeoutMs }) {
  const load = async (...paths) => {
    let last;
    for (const p of paths) {
      try { return await import(/* @vite-ignore */ `${base}${p}`); } catch (e) { last = e; }
    }
    throw last;
  };
  const { stateFromElements } = await load('src/physics/orbital.ts');
  const { R_EARTH } = await load('src/physics/constants.ts');
  const { tumblingBoxArea } = await load('src/orbit/reentry.ts');
  // the loaders: src/orbit/solar-activity.ts since W-O, src/physics/propagator/activity.ts before it
  const { measuredActivity } = await load('src/orbit/solar-activity.ts', 'src/physics/propagator/activity.ts');
  const SOLAR = (await load('src/data/solar-daily.json')).default;
  const SW = await (await fetch(`${base}data/space-weather.json`)).json();

  const DEG = Math.PI / 180;
  const JD0 = Date.UTC(2026, 8, 21) / 86400000 + 2440587.5;
  const NAPA2 = { mass: 10, area: tumblingBoxArea([0.2, 0.1, 0.3405]), cd: 2.2, cr: 1.2 };
  const series = measuredActivity(SOLAR, SW.data, 'expected').series;
  const { r, v } = stateFromElements(R_EARTH + 300e3, 0, 51.6 * DEG, 0, 0, 0);
  const forces = { j2: true, j3j4: true, drag: true, sun: true, moon: true, srp: true, activity: series };
  const request = {
    r0: [r.x, r.y, r.z], v0: [v.x, v.y, v.z], jd0: JD0,
    options: {
      method: 'cowell', duration: 25 * 365 * 86400, forces, spacecraft: { ...NAPA2, cr: 1.3 }, samples: 600,
      ...(tolerance === null ? {} : { tolerance }),
    },
  };
  const warm = { ...request, options: { ...request.options, duration: 86400, samples: 4 } };

  const results = [];
  for (let k = 0; k < runs; k++) {
    results.push(await new Promise((done) => {
      const worker = new Worker(`${base}src/physics/lifetime.worker.ts`, { type: 'module' });
      const born = performance.now();
      let posted = 0, coldMs = 0, stage = 0, progress = 0;
      const timer = setTimeout(() => { worker.terminate(); done({ failure: `no answer within ${timeoutMs / 1000} s` }); }, timeoutMs);
      worker.onerror = (e) => { clearTimeout(timer); worker.terminate(); done({ failure: `worker error: ${e.message || '(none)'}` }); };
      worker.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress') { if (stage === 1) progress++; return; }
        if (m.type === 'error') { clearTimeout(timer); worker.terminate(); done({ failure: `a reply of type error: ${m.message}` }); return; }
        if (m.type !== 'result') return;
        if (stage === 0) { coldMs = performance.now() - born; stage = 1; posted = performance.now(); worker.postMessage(request); return; }
        const ms = performance.now() - posted;
        clearTimeout(timer);
        worker.terminate();
        const res = m.result;
        done({ ms, coldMs, progress, lifetimeDays: res.lifetime === null ? null : res.lifetime / 86400, steps: res.steps, samples: res.samples.length });
      };
      worker.postMessage(warm);
    }));
  }
  return { results, request: { jd0: JD0, method: request.options.method, duration: request.options.duration, samples: request.options.samples, tolerance: request.options.tolerance ?? null, activityDays: series.f107.length } };
}

async function main(args) {
  const rest = [];
  let tolerance = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--tolerance') tolerance = Number(args[++i]);
    else rest.push(args[i]);
  }
  const [target, outArg] = rest;
  if (!/^https?:\/\//.test(target ?? '') || !outArg || (tolerance !== null && !(tolerance > 0))) {
    console.error('usage: node tests/fixtures/astro/evidence/wo-time/time-c02.mjs <URL of the development server> <out.json> [--tolerance 1e-9]');
    return false;
  }
  const base = target.endsWith('/') ? target : `${target}/`;
  const browser = await launchBrowser();
  const out = { target: base, browser: browser.version(), node: process.version, tolerance, runs: [] };
  let ok = true;
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(e.message));
    const res = await page.goto(`${base}manifest.webmanifest`, { waitUntil: 'load' });
    if (!res?.ok()) throw new Error(`manifest.webmanifest: HTTP ${res?.status()}`);
    const got = await page.evaluate(inPage, { base, tolerance, runs: RUNS, timeoutMs: RUN_TIMEOUT_MS });
    out.request = got.request;
    out.runs = got.results;
    out.consoleErrors = consoleErrors;
    await context.close();
    got.results.forEach((r, k) => {
      if (r.failure) { ok = false; console.log(`FAIL run ${k + 1}: ${r.failure}`); return; }
      console.log(`ok   run ${k + 1}: ${(r.ms / 1000).toFixed(2)} s from the post to the answer (cold start ${(r.coldMs / 1000).toFixed(2)} s), lifetime ${r.lifetimeDays === null ? 'none' : `${r.lifetimeDays.toFixed(3)} d`}, ${r.steps} steps, ${r.samples} samples, ${r.progress} progress messages`);
    });
    const times = got.results.filter((r) => !r.failure).map((r) => r.ms).sort((a, b) => a - b);
    if (times.length === RUNS) {
      out.medianMs = times[(RUNS - 1) / 2];
      console.log(`median ${(out.medianMs / 1000).toFixed(2)} s of ${RUNS}`);
    }
    if (consoleErrors.length) console.log(`console errors: ${consoleErrors.join(' | ')}`);
  } finally {
    await browser.close();
  }
  out.ok = ok;
  writeFileSync(resolve(outArg), `${JSON.stringify(out, null, 2)}\n`);
  return ok;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit((await main(process.argv.slice(2))) ? 0 : 1);
}
