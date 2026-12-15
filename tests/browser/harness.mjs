/**
 * The browser-journey harness: one Chromium per journey, a fresh context per page the
 * journey opens, the app's WebMCP tools reachable from the test as
 * `app.mcp(name, input)`, and failures collected rather than thrown so a
 * journey reports everything that went wrong in one run.
 *
 * Playwright comes from the `playwright` devDependency, or from the module
 * `PLAYWRIGHT` names; the browser is Playwright's own Chromium, or the
 * executable `CHROMIUM` names (a machine with a preinstalled browser).
 *
 * A journey (tests/browser/journeys/*.mjs) exports
 *   export const smoke = true;          // part of `npm run test:browser:smoke`
 *   export const timeoutMs = 180_000;   // optional, the default below
 *   export default async function (t) { … }
 * where `t` is the object `createJourney` returns.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
  // CO-3 (M-LAUNCH-019): the G2 screenshot and layout matrix. Sizes are the
  // page's CSS viewport (the area under the browser's own toolbars).
  'laptop-1280x800': { width: 1280, height: 800 },
  'laptop-1366x768': { width: 1366, height: 768 },
  'desktop-1920x1080': { width: 1920, height: 1080 },
  'laptop-1100x650': { width: 1100, height: 650 },
  'projector-1280x720': { width: 1280, height: 720 },
  'tablet-768x1024': { width: 768, height: 1024 },
  'phone-390x844': { width: 390, height: 844 },
  'phone-320x740': { width: 320, height: 740 },
  // either side of the layout's breakpoints (max-width 860 px and 1180 px)
  'edge-860x800': { width: 860, height: 800 },
  'edge-861x800': { width: 861, height: 800 },
  'edge-1180x800': { width: 1180, height: 800 },
  'edge-1181x800': { width: 1181, height: 800 },
  // Browser zoom on a laptop screen, emulated: at zoom z the page lays out in
  // a CSS viewport of the screen size divided by z (to the nearest pixel)
  // and draws z device pixels per CSS pixel, so `zoom` multiplies the
  // context's deviceScaleFactor (RENDER_SCALE × z). Layout depends on the CSS
  // size only; the factor changes the canvas resolution and `resolution` queries.
  'zoom125-1280x800': { width: 1024, height: 640, zoom: 1.25 },
  'zoom150-1280x800': { width: 853, height: 533, zoom: 1.5 },
  'zoom125-1366x768': { width: 1093, height: 614, zoom: 1.25 },
  'zoom150-1366x768': { width: 911, height: 512, zoom: 1.5 },
};

/** A preset name or a size: `{ width, height, zoom }` (zoom 1 unless the preset says otherwise). */
export function viewportSize(viewport) {
  const size = typeof viewport === 'string' ? VIEWPORTS[viewport] : viewport;
  if (!size) throw new Error(`unknown viewport preset "${viewport}"`);
  return { width: size.width, height: size.height, zoom: size.zoom ?? 1 };
}

/** Software WebGL (ANGLE on SwiftShader): the CI runners and containers have no GPU. */
const CHROMIUM_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/**
 * The device pixel ratio pages open at. Software WebGL draws the scene at
 * about one frame a second at 1280×800 on a 4-core runner; at 0.5 the canvas
 * has a quarter of the pixels and the frame rate roughly doubles, while CSS
 * layout, hit-testing and every viewport size stay exactly as set.
 * `BROWSER_SCALE=1` renders at full resolution (sharper screenshots).
 */
export const RENDER_SCALE = Number(process.env.BROWSER_SCALE) || 0.5;

export const DEFAULT_TIMEOUT_MS = 180_000;

/** Explicit document/app waits own the reload; do not add click's separate
 * navigation barrier. Click still checks actionability at its usual deadline. */
export async function reloadDocument(page, control, ready = () => page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 120_000 })) {
  await Promise.all([
    page.waitForEvent('domcontentloaded', { timeout: 60_000 }),
    control.click({ noWaitAfter: true }),
  ]);
  await ready();
}

/**
 * Hold (or let go) the page's animation frames (`initScript`). Best effort:
 * a closed or navigating page, or one whose main thread does not answer
 * within 5 s, is screenshotted as it is; the release that `press` sends after
 * its press then stays queued on the page, and the frames stay held until it
 * gets through.
 */
async function holdFrames(page, on) {
  if (page.isClosed()) return;
  let timer;
  await Promise.race([
    page.evaluate((hold) => window.__holdFrames?.(hold), on).catch(() => {}),
    new Promise((resolve) => { timer = setTimeout(resolve, 5_000); }),
  ]).finally(() => clearTimeout(timer));
}

/**
 * What a page said while the journey ran, kept for a failed journey's
 * diagnostics only (nothing asserts on it): its console's errors and warnings,
 * its other console messages, its uncaught errors, its requests that failed or
 * were answered with an error status, and whether its renderer crashed. A page
 * whose script never started (HANDOVER-S20 section 5, trap 17) left nothing of
 * this in the log before. Each list is bounded so that a chatty page cannot
 * flood the log: its first and its newest entries are kept and those between
 * are counted, and each text is cut to one line. Errors and warnings have a
 * list of their own, so that ordinary messages cannot push them out. URLs lose
 * their queries and fragments, as the pending requests do.
 */
const TRAIL_KEEP = 40;
const TRAIL_TEXT = 300;
const plainUrl = (raw) => { try { const url = new URL(raw); return `${url.origin}${url.pathname}`; } catch { return String(raw ?? ''); } };
const oneLine = (text) => String(text ?? '').split('\n')[0].slice(0, TRAIL_TEXT);
const PROBLEMS = new Set(['error', 'warning', 'assert']);
function pageTrail(page) {
  const opened = Date.now();
  const lists = { consoleProblems: [], consoleOther: [], pageErrors: [], failedRequests: [], errorResponses: [] };
  const dropped = Object.fromEntries(Object.keys(lists).map((key) => [key, 0]));
  const push = (key, entry) => {
    const list = lists[key];
    list.push({ atMs: Date.now() - opened, ...entry });
    // keep the first half and the newest; what went in between is counted
    if (list.length > TRAIL_KEEP) { list.splice(TRAIL_KEEP / 2, 1); dropped[key]++; }
  };
  let crashed = null;
  page.on('console', (message) => {
    const where = message.location();
    push(PROBLEMS.has(message.type()) ? 'consoleProblems' : 'consoleOther', { type: message.type(), text: oneLine(message.text()),
      at: where?.url ? `${plainUrl(where.url)}:${where.lineNumber ?? 0}` : undefined });
  });
  page.on('pageerror', (error) => push('pageErrors', { text: oneLine(error?.message ?? error) }));
  page.on('requestfailed', (request) => push('failedRequests', { url: plainUrl(request.url()), failure: oneLine(request.failure()?.errorText) }));
  page.on('response', (response) => { if (response.status() >= 400) push('errorResponses', { url: plainUrl(response.url()), status: response.status() }); });
  page.on('crash', () => { crashed = Date.now() - opened; });
  return () => ({ ...lists, dropped, crashedAtMs: crashed });
}

async function pageDiagnostics(page, pendingRequests, trail = null) {
  const said = trail ? { trail: trail() } : {};
  if (page.isClosed()) return { closed: true, ...said };
  let timer;
  const state = await Promise.race([
    page.evaluate(() => ({
      readyState: document.readyState, visibility: document.visibilityState, hash: location.hash,
      appReady: !!document.querySelector('#loading.hidden'), fonts: document.fonts.status,
      fontFaces: [...document.fonts].map((font) => ({ family: font.family, status: font.status })),
      openDialogs: [...document.querySelectorAll('dialog[open]')].map((dialog) => dialog.id),
      focus: document.activeElement?.id || document.activeElement?.tagName,
      // start-up's steps (src/main.ts markStartup), ms after this document's navigation began: which one a slow load waited on
      startup: Object.fromEntries(performance.getEntriesByType('mark').filter((m) => m.name.startsWith('orbitlab:'))
        .map((m) => [m.name.slice('orbitlab:'.length), Math.round(m.startTime)])),
      navigation: (() => { const n = performance.getEntriesByType('navigation')[0]; return n ? { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), type: n.type } : null; })(),
      sinceNavigation: Math.round(performance.now()),
      canvases: [...document.querySelectorAll('canvas')].map((canvas) => {
        const style = getComputedStyle(canvas), box = canvas.getBoundingClientRect();
        return { id: canvas.id, width: canvas.width, height: canvas.height, cssWidth: box.width, cssHeight: box.height,
          display: style.display, visibility: style.visibility };
      }),
    })).catch((error) => ({ evaluationError: String(error.message).split('\n')[0] })),
    new Promise((resolve) => { timer = setTimeout(() => resolve({ evaluationTimedOut: true }), 5_000); }),
  ]).finally(() => clearTimeout(timer));
  return { ...state, pendingRequests: [...pendingRequests.values()], ...said };
}

/**
 * What the browser's processes are doing, read through the browser process so
 * it answers while a page's main thread is blocked (page diagnostics then time
 * out): the CPU seconds each kind of process used over three seconds — a busy
 * GPU process is slow software rendering, nothing busy is a hang — and the
 * GPU's feature status.
 */
async function browserDiagnostics(browser) {
  let session = null;
  try {
    session = await browser.newBrowserCDPSession();
    const sample = async () => (await session.send('SystemInfo.getProcessInfo')).processInfo;
    const before = await sample();
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    const after = await sample();
    const cpuSeconds = {};
    for (const p of after) {
      const used = p.cpuTime - (before.find((q) => q.id === p.id)?.cpuTime ?? 0);
      cpuSeconds[p.type] = Math.round(((cpuSeconds[p.type] ?? 0) + used) * 100) / 100;
    }
    const { gpu } = await session.send('SystemInfo.getInfo');
    return { cpuSecondsOver3s: cpuSeconds, processes: after.map((p) => p.type),
      gpu: { featureStatus: gpu.featureStatus, devices: gpu.devices.map((d) => `${d.vendorString} ${d.deviceString} ${d.driverVersion}`.trim()) } };
  } catch (error) {
    return { browserError: String(error?.message ?? error).split('\n')[0] };
  } finally {
    await session?.detach().catch(() => {});
  }
}

/** The app's language (`src/i18n/index.ts`) and the browser locale that goes with it. */
const LOCALES = { en: 'en-GB', ru: 'ru-RU', th: 'th-TH' };

export async function launchBrowser() {
  const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
  return chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: CHROMIUM_ARGS });
}

/**
 * Runs before any of the app's scripts in every page of a context: a stand-in
 * for a browser-hosted MCP client (`navigator.modelContext`), the guided tour
 * marked as seen, and the language picked unless the page already chose one.
 */
function initScript({ lang, guide }) {
  const tools = new Map();
  navigator.modelContext = { registerTool: (tool) => { tools.set(tool.name, tool); } };
  window.__mcp = async (name, input = {}) => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`no WebMCP tool "${name}" (registered: ${[...tools.keys()].join(', ') || 'none'})`);
    return JSON.parse(JSON.stringify(await tool.execute(input)));
  };
  try {
    // the app hides the guide for 'dismissed' only (src/ui/help-state.ts); the
    // first boot moves this key into the learner's workspace (F7, CO-3 report)
    if (!guide) localStorage.setItem('orbitlab.guide.v1', 'dismissed');
    if (lang && !localStorage.getItem('orbitlab.lang')) localStorage.setItem('orbitlab.lang', lang);
  } catch { /* storage off: the app falls back to its defaults */ }
  // `window.__holdFrames(true)` keeps the page's animation-frame callbacks
  // waiting until `__holdFrames(false)`; a callback whose frame comes while
  // held runs in the first frame after. `app.shot` holds them over a
  // screenshot (see there). Not held, each callback runs in its own frame.
  const raf = window.requestAnimationFrame.bind(window);
  const caf = window.cancelAnimationFrame.bind(window);
  const live = new Map(); // id → the browser's id
  const waiting = new Map(); // id → callback, its frame came while held
  let held = false, ids = 0;
  const arm = (id, callback) => live.set(id, raf((now) => {
    live.delete(id);
    if (held) waiting.set(id, callback);
    else callback(now);
  }));
  window.requestAnimationFrame = (callback) => { const id = ++ids; arm(id, callback); return id; };
  window.cancelAnimationFrame = (id) => {
    waiting.delete(id);
    if (live.has(id)) { caf(live.get(id)); live.delete(id); }
  };
  window.__holdFrames = (on) => {
    held = !!on;
    if (held) return;
    const due = [...waiting];
    waiting.clear();
    for (const [id, callback] of due) arm(id, callback);
  };
}

/**
 * The context one journey runs in. `base` is the app's URL (ending in
 * `/Orbitlab/`), `server` the in-process server when the runner started one
 * (null against an external URL), `shots` the screenshot directory or null.
 */
export function createJourney({ name, browser, base, server = null, distDir = null, shots = null }) {
  const failures = [];
  const apps = [];
  const t = {
    name, browser, base, server, distDir, shots,
    failures,
    log: (...args) => console.log(`  [${name}]`, ...args),
    /** Record a failure and carry on. */
    fail: (msg) => { failures.push(msg); console.error(`  [${name}] FAIL: ${msg}`); },
    /** Record a failure when `ok` is false; returns `ok`. */
    check: (ok, msg) => { if (!ok) t.fail(msg); return !!ok; },

    /**
     * Open the app in a new context: `hash` the route (`#/launch/watch`),
     * `viewport` a preset name (VIEWPORTS) or a size, `lang` en/ru/th, `touch` a touch
     * screen, `guide` true to leave the first-visit tour on. `fixedTime`
     * keeps Date stable across reloads while timers and animation frames run.
     */
    async open({ hash = '', viewport = 'desktop', lang = 'en', touch = false, guide = false, fixedTime, contextOptions = {} } = {}) {
      const { zoom, ...size } = viewportSize(viewport);
      const context = await browser.newContext({
        viewport: size, deviceScaleFactor: RENDER_SCALE * zoom, locale: LOCALES[lang] ?? lang, hasTouch: touch, isMobile: touch && size.width < 600,
        ...contextOptions,
      });
      if (fixedTime !== undefined) await context.clock.setFixedTime(fixedTime);
      await context.addInitScript(initScript, { lang, guide });
      const page = await context.newPage();
      const errors = [];
      const pendingRequests = new Map();
      page.on('request', (request) => {
        const url = new URL(request.url());
        pendingRequests.set(request, `${url.origin}${url.pathname}`); // no queries or fragments in CI diagnostics
      });
      page.on('requestfinished', (request) => pendingRequests.delete(request));
      page.on('requestfailed', (request) => pendingRequests.delete(request));
      page.on('pageerror', (e) => errors.push(e.message));
      const trail = pageTrail(page);
      const app = {
        context, page, errors,
        /** The loading screen is gone: the app has booted. */
        ready: () => page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 120_000 }),
        goto: async (h = '') => { await page.goto(`${base}${h}`, { waitUntil: 'domcontentloaded', timeout: 120_000 }); await app.ready(); },
        /** Call one of the app's WebMCP tools (src/mcp.ts); throws what the tool throws. */
        mcp: (tool, input = {}) => page.evaluate(([n, i]) => window.__mcp(n, i), [tool, input]),
        /**
         * A screenshot into the run's directory, if it has one, of the page as
         * it stands. Its animation frames are held while it is taken, as
         * `animations: 'disabled'` holds its CSS animations; the canvas keeps
         * its last frame. A capture waits for compositor frames that hold the
         * canvas's newest frame, so for all the WebGL work queued before it.
         * On the runners' software GPU the headless shell lets the landing
         * page's scene run 5 to 12 frames (seconds) ahead of the GPU, and a
         * page left drawing queued more frames while the capture waited for
         * them: 9 to 15 s on a loaded 4-core container, over 30 s on CI
         * (teaching-held). Held, it waits only for what was already queued.
         */
        shot: async (label) => {
          if (!shots) return null;
          mkdirSync(shots, { recursive: true });
          const path = join(shots, `${name}-${label}.png`);
          await holdFrames(page, true);
          try {
            await page.screenshot({ path, animations: 'disabled' });
          } finally {
            await holdFrames(page, false);
          }
          return path;
        },
        diagnostics: () => pageDiagnostics(page, pendingRequests, trail),
        /** Fail on any uncaught page error so far. */
        checkErrors: () => t.check(errors.length === 0, `page errors: ${errors.join(' | ')}`),
      };
      apps.push(app);
      await app.goto(hash);
      // F7: a journey that did not ask for the first-use guide must not run under it
      if (!guide) t.check(await page.locator('#first-use-guide').isHidden(), 'the first-use guide is open although the journey opened the app with guide: false');
      return app;
    },

    /** Poll `fn` (async allowed) until it returns a truthy value; the value, or null on timeout. */
    async until(fn, { timeoutMs = 10_000, intervalMs = 100 } = {}) {
      const end = Date.now() + timeoutMs;
      for (;;) {
        const v = await fn();
        if (v) return v;
        if (Date.now() > end) return null;
        await new Promise((r) => setTimeout(r, intervalMs));
      }
    },

    /** Screenshots of every page still open, for a failed journey. */
    async shotAll(label = 'failure') {
      const out = [];
      for (const [i, app] of apps.entries()) {
        if (app.page.isClosed()) continue;
        try { out.push(await app.shot(apps.length > 1 ? `${label}-${i + 1}` : label)); } catch { /* the page may be gone */ }
      }
      return out.filter(Boolean);
    },

    /** Preserve readiness/resource state without turning diagnostics into a new assertion. */
    async diagnose() {
      const data = await Promise.all(apps.map((app) => app.diagnostics()));
      t.log('failure diagnostics:', JSON.stringify(data));
      const processes = await browserDiagnostics(browser);
      t.log('browser diagnostics:', JSON.stringify(processes));
      if (shots) {
        mkdirSync(shots, { recursive: true });
        writeFileSync(join(shots, `${name}-diagnostics.json`), `${JSON.stringify({ pages: data, browser: processes }, null, 2)}\n`);
      }
      return data;
    },

    async close() {
      for (const app of apps) await app.context.close().catch(() => {});
    },
  };
  return t;
}

/**
 * Press on `locator` the way a person would: at the centre of its box, by
 * `mouse` or `touch`, after checking that the point really lands on it (a
 * covering element is reported as a failure, not waited out). Resolves to
 * false (and records the failure) when it could not.
 *
 * No app frame may move the target between its box, the hit test and the
 * press. The box and the hit test are read in one task on the page, which
 * first holds the page's animation frames (as `app.shot` holds them over a
 * capture), and the frames stay held until the press has been sent, so no
 * animation-frame callback runs between the box, the hit test and the press;
 * one whose frame came meanwhile runs in the first frame after. (Only those
 * callbacks are held: timers, ResizeObserver callbacks and worker messages
 * still run.) They used to be three round trips with app frames free to run
 * between them, and on the runners' software GPU a frame takes roughly half a
 * second to a second (see RENDER_SCALE). r2-flight-shell failed so on Pages
 * (39159723856 and three more runs): "⚙ Setup again … lands on
 * select#warp-select". A local reproduction with the runners' font matches it
 * to the frame that brings back the 6-DOF controls after Launch, which raises
 * the playback row 48.5 px between ⚙ Setup's box and its hit test
 * (docs/development/reports/r2-flight-shell-press-race.md).
 */
export async function press(t, app, locator, how, what) {
  let held = false;
  try {
    const { box, hit } = await measure(locator, true);
    held = true;
    if (!box) { t.fail(`${what}: not visible for a ${how} press`); return false; }
    if (hit) { t.fail(`${what}: a ${how} press at its centre lands on ${hit}`); return false; }
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    if (how === 'touch') await app.page.touchscreen.tap(x, y);
    else await app.page.mouse.click(x, y);
    return true;
  } finally {
    // only a hold this press took: a failed journey's screenshots hold frames too
    if (held) await holdFrames(app.page, false);
  }
}

/**
 * In one task on the page (so on one layout): hold its animation frames when
 * `hold` (the caller lets them go), then read `locator`'s box in viewport px,
 * as `boundingBox()` gives it (null when it has none, e.g. `display: none`),
 * and what a press at the box's centre lands on: null for the element itself
 * or inside it, else a description of what covers it.
 */
function measure(locator, hold = false) {
  return locator.evaluate((el, holdFrames) => {
    if (holdFrames) window.__holdFrames?.(true);
    if (!el.getClientRects().length) return { box: null, hit: null };
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const hit = top && (el === top || el.contains(top)) ? null : (top ? `${top.tagName.toLowerCase()}${top.id ? `#${top.id}` : ''}.${[...top.classList].join('.')}` : 'nothing');
    return { box: { x: r.x, y: r.y, width: r.width, height: r.height }, hit };
  }, hold);
}

/**
 * Whether a person could reach `locator` without pressing it: scrolled into
 * view, its box lies inside the viewport and a press at its centre would land
 * on it (not on something covering it). Records the failure and resolves to
 * false when not. The box and the hit test come from one layout (`measure`).
 */
export async function reachable(t, app, locator, what) {
  await locator.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
  const { box, hit } = await measure(locator);
  if (!box || box.width === 0 || box.height === 0) { t.fail(`${what}: not on screen`); return false; }
  const vp = app.page.viewportSize();
  if (box.x < -1 || box.y < -1 || box.x + box.width > vp.width + 1 || box.y + box.height > vp.height + 1) {
    t.fail(`${what}: outside the ${vp.width}×${vp.height} viewport (${JSON.stringify(box)})`);
    return false;
  }
  if (hit) { t.fail(`${what}: a press at its centre would land on ${hit}`); return false; }
  return true;
}

/**
 * Activate `locator` from the keyboard: give it the focus, confirm it took it
 * (a control that cannot be focused is a failure), then press `key`.
 */
export async function keyOn(t, app, locator, key, what) {
  await locator.focus();
  const focused = await locator.evaluate((el) => document.activeElement === el);
  if (!focused) { t.fail(`${what}: does not take the keyboard focus`); return false; }
  await app.page.keyboard.press(key);
  return true;
}
