/**
 * S20 W-L, the page's main-thread flight: what is done while the flight's
 * data load is kept. A flight on the main thread (`?physics=inline`, no
 * physics worker, or a worker that failed) flies the flight's data, a lazy
 * chunk (src/physics/flight-data.ts, `flight-data-*.js` in the build), and
 * every request for a mission waits for it at one gate
 * (src/session/flight-data-gate.ts; docs/development/reports/W-L-report.md,
 * "The page's main-thread flight, a second round"). Every other journey flies
 * with the worker, where nothing waits.
 *
 * Each step loads the page anew with the chunk's request held back, does its
 * presses while the page waits, lets the request go and reads what flies:
 *
 * 1. a Launch pressed while the data load is kept: nothing flies before the
 *    chunk arrives, and the mission that was configured flies after;
 * 2. a viewer launch (Watch) started while the data load flies and is still
 *    the viewer's launch: its payload's name beside the vehicle's, and the
 *    launch marked as the current one in the viewer's list;
 * 3. a Launch, then an edit in the setup, while the data load: the mission
 *    pressed flies and the edit stays in the setup for the next launch;
 * 4. with the worker (the default), the flight worker's script refused while
 *    a mission plays: the page falls back to the main thread and waits for
 *    the data; a Launch of another mission made meanwhile flies that mission,
 *    not the failed session's.
 *
 * What flies is read from the simulation through WebMCP (`read_flight_state`:
 * the vehicle and satellite of the mission built, `playing`, the mission
 * clock, the thread the physics runs on), the page's stage from
 * `body[data-flight-stage]`, and the viewer's identity from the page (step 2).
 * A step that fails does not stop the ones after it: each has a document of
 * its own and sets its own mission, whatever the one before left stored.
 */
import { press } from '../harness.mjs';

export const smoke = false;
export const timeoutMs = 240_000;

/** The flight's data as the page's own lazy chunk, and the physics worker's script. */
const DATA = /\/assets\/flight-data-[^/]+\.js$/;
const WORKER = /\/assets\/flight\.worker-[^/]+\.js$/;

/** The software-rendered page draws a few frames a second: allow a response this long. */
const RESPOND_MS = 20_000;
/** A mission built after the chunk arrived, flying: the build, the first frames and a moving clock. */
const FLY_MS = 30_000;

/** The vehicle a fresh page opens with, and another one, so that the mission flown can be told from the one before it. */
const FIRST_VEHICLE = 'soyuz21a';
const OTHER_VEHICLE = 'falcon9';
/** The viewer's launch of step 2, and its payload's name as the page shows it in English (`watch.payload.bandwagon`). */
const VIEWER = { id: 'falcon9Bandwagon', vehicleId: 'falcon9', satelliteId: 'cubesats', payload: 'Bandwagon-1 (11 satellites)' };

/**
 * Hold every request for `pattern` until `release()` (answered as usual) or
 * `refuse()` (failed, as a dropped connection); later requests get the same
 * answer at once. `asked` counts the requests seen.
 */
async function hold(page, pattern) {
  let decide;
  const decided = new Promise((resolve) => { decide = resolve; });
  const h = {
    asked: 0, answer: null,
    release: () => { h.answer ??= 'continue'; decide(); },
    refuse: () => { h.answer ??= 'abort'; decide(); },
  };
  await page.route((url) => pattern.test(url.pathname), async (route) => {
    h.asked++;
    await decided;
    // the document may be gone by now (a step that ended early)
    await (h.answer === 'abort' ? route.abort('internetdisconnected') : route.continue()).catch(() => {});
  });
  return h;
}

/**
 * The next step's document: the page is loaded again at `query` (each step has
 * a query of its own, so each load is a new document) with the data chunk
 * held, and the worker's script too when `worker`. The routes are set before
 * the document loads, on the page the journey opened once for that.
 */
async function loadHeld(app, { query, hash, worker = false }) {
  await app.page.unrouteAll({ behavior: 'ignoreErrors' });
  const data = await hold(app.page, DATA);
  const script = worker ? await hold(app.page, WORKER) : null;
  await app.goto(`${query}${hash}`);
  return { data, script };
}

const brief = (s) => (s?.hasMission
  ? `${s.vehicle.id} with ${s.satellite.id}, playing ${s.playing}, T${s.cursorTimeS.toFixed(2)}, physics ${s.performance?.physicsThread}`
  : 'no mission built');

function readers(t, app) {
  const { page } = app;
  const state = () => app.mcp('read_flight_state');
  // the live cursor follows the simulation only when the page draws a frame: two of its frames between two reads
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  const stage = () => page.evaluate(() => document.body.dataset.flightStage ?? null);
  return {
    state, stage,
    /** The page has asked for the held request and is waiting on it. */
    waiting: async (held, name, what) => t.check(await t.until(() => held.asked > 0 && held.answer === null, { timeoutMs: RESPOND_MS }),
      `${name}: ${what} was not asked for and held (requests seen: ${held.asked}); the step cannot show the wait`),
    /** Before the chunk is let go: no clock moves, and no mission of `not` (a vehicle id) has been built. */
    nothingFlies: async (name, not) => {
      const a = await state();
      await drawn();
      const b = await state();
      const moved = b.hasMission && a.hasMission && b.cursorTimeS !== a.cursorTimeS;
      t.check(!moved, `${name}: expected nothing to fly before the flight's data arrive, but the mission clock moved (${brief(a)} → ${brief(b)})`);
      if (not) t.check(!(b.hasMission && b.vehicle.id === not), `${name}: expected no ${not} mission built before the flight's data arrive, found ${brief(b)}`);
      return b;
    },
    /** After the chunk is let go: `want(state)` holds, it is playing on the main thread and its clock moves on. */
    flies: async (name, want, wanted) => {
      let last = null, from = null;
      const ok = await t.until(async () => {
        last = await state();
        if (!(last.hasMission && want(last) && last.playing)) { from = null; return false; }
        from ??= last.cursorTimeS;
        return last.cursorTimeS > from + 0.2;
      }, { timeoutMs: FLY_MS, intervalMs: 250 });
      t.check(ok, `${name}: expected ${wanted} to fly once the flight's data arrived (built, playing, the mission clock advancing); after ${FLY_MS / 1000} s the page has ${brief(last)}, stage "${await stage()}"`);
      if (!ok) return null;
      t.check(last.performance?.physicsThread === 'inline', `${name}: expected the flight on the main thread, the physics runs on "${last.performance?.physicsThread}"`);
      const s = await stage();
      t.check(s === 'flight', `${name}: expected the page in its flight stage once it flies, body[data-flight-stage] is "${s}"`);
      return last;
    },
  };
}

/**
 * Run one step in a document of its own. Whatever it throws is its failure and
 * the steps after it still run; its held requests are let go when it ends.
 */
async function step(t, app, name, options, body) {
  const before = t.failures.length, errors = app.errors.length;
  let held = null;
  try {
    held = await loadHeld(app, options);
    await body(held);
    const said = app.errors.slice(errors);
    t.check(said.length === 0, `${name}: page errors: ${said.join(' | ')}`);
  } catch (e) {
    t.fail(`${name}: threw: ${e?.stack ?? e}`);
  }
  held?.data.release();
  held?.script?.release();
  if (t.failures.length > before) await app.shot(`${name.split(' (')[0].replace(' ', '-')}-failed`).catch(() => {});
}

export default async function flightDataGate(t) {
  // opened once, with the worker, so that each step's routes are set before its document loads; the service worker
  // is blocked so that every request is the page's
  const app = await t.open({ hash: '#/launch/engineer', contextOptions: { serviceWorkers: 'block' } });
  const { page } = app;
  const r = readers(t, app);
  const launchButton = page.locator('#setup .launch-button');

  // 1. a Launch pressed while the data load is kept
  let name = 'step 1 (Launch while the data load)';
  await step(t, app, name, { query: '?physics=inline&step=1', hash: '#/launch/engineer' }, async ({ data }) => {
    if (!await r.waiting(data, name, 'the flight-data chunk')) return;
    await launchButton.waitFor();
    const set = await app.mcp('configure_mission', { vehicleId: OTHER_VEHICLE });
    if (!await press(t, app, launchButton, 'mouse', `${name}: Launch`)) return;
    const before = await r.nothingFlies(name, OTHER_VEHICLE);
    t.log(`${name}: ${set.config.vehicleId} with ${set.config.satelliteId} configured, Launch pressed, chunk held: ${brief(before)}, stage "${await r.stage()}"`);
    data.release();
    const flown = await r.flies(name, (s) => s.vehicle.id === OTHER_VEHICLE && s.satellite.id === set.config.satelliteId,
      `the mission configured (${OTHER_VEHICLE} with ${set.config.satelliteId})`);
    if (flown) t.log(`${name}: flies ${brief(flown)}`);
  });

  // 2. a viewer launch started while the data load keeps its identity
  name = 'step 2 (viewer launch while the data load)';
  await step(t, app, name, { query: '?physics=inline&step=2', hash: '#/launch/watch' }, async ({ data }) => {
    if (!await r.waiting(data, name, 'the flight-data chunk')) return;
    const mission = page.locator(`.watch-picker .watch-mission[data-mission="${VIEWER.id}"]`);
    if (!t.check(await t.until(() => mission.isVisible(), { timeoutMs: RESPOND_MS }), `${name}: the viewer's list of launches is not open on arrival`)) return;
    if (!await press(t, app, mission, 'mouse', `${name}: the "${VIEWER.id}" launch`)) return;
    const before = await r.nothingFlies(name, null);
    t.log(`${name}: "${VIEWER.id}" picked, chunk held: ${brief(before)}`);
    data.release();
    const flown = await r.flies(name, (s) => s.vehicle.id === VIEWER.vehicleId && s.satellite.id === VIEWER.satelliteId,
      `the viewer's launch "${VIEWER.id}" (${VIEWER.vehicleId} with ${VIEWER.satelliteId})`);
    if (!flown) return;
    // the viewer's identity, as the page shows it: the payload's own name beside the vehicle's (not the satellite's
    // catalogue name), the list closed, and the launch marked as the current one when the list is opened again
    const shown = await page.evaluate(() => document.getElementById('mission-name')?.textContent ?? '');
    t.log(`${name}: flies ${brief(flown)}, shown as "${shown}"`);
    t.check(shown.includes(VIEWER.payload), `${name}: expected the mission's name to carry the viewer's payload name "${VIEWER.payload}" once it flies, the page shows "${shown}"`);
    t.check(await page.locator('.watch-picker').isHidden(), `${name}: expected the viewer's list closed once its launch flies, it is still open`);
    if (!await press(t, app, page.locator('.watch-missions-btn'), 'mouse', `${name}: Choose a launch`)) return;
    await t.until(() => page.locator('.watch-picker').isVisible(), { timeoutMs: RESPOND_MS });
    const current = await page.evaluate(() => [...document.querySelectorAll('.watch-picker .watch-mission.current')].map((b) => b.dataset.mission));
    t.check(current.length === 1 && current[0] === VIEWER.id,
      `${name}: expected the viewer to know its launch once it flies (its list marks "${VIEWER.id}" as the current one), it marks ${current.length ? current.join(', ') : 'none'}`);
  });

  // 3. a Launch, then an edit, while the data load
  name = 'step 3 (Launch, then an edit, while the data load)';
  await step(t, app, name, { query: '?physics=inline&step=3', hash: '#/launch/engineer' }, async ({ data }) => {
    if (!await r.waiting(data, name, 'the flight-data chunk')) return;
    await launchButton.waitFor();
    const set = await app.mcp('configure_mission', { vehicleId: OTHER_VEHICLE });
    const pressed = set.config.satelliteId;
    if (!await press(t, app, launchButton, 'mouse', `${name}: Launch`)) return;
    // the edit: another payload, picked in the setup's own field as a person would
    const field = page.locator('#setup select[data-field="setup.satellite"]');
    const choice = await field.evaluate((sel) => (sel.disabled ? null : [...sel.options].map((o) => o.value).find((v) => v !== sel.value) ?? null), null, { timeout: 5000 }).catch(() => null);
    if (!t.check(choice, `${name}: expected the setup open to an edit while its Launch waits for the flight's data; its payload field is missing, disabled or has one choice`)) return;
    await field.selectOption(choice);
    const setup = () => page.evaluate(() => window.orbitlab.panel.state.satelliteId);
    t.check(await setup() === choice, `${name}: the edit did not reach the setup (payload "${await setup()}", picked "${choice}")`);
    const before = await r.nothingFlies(name, OTHER_VEHICLE);
    t.log(`${name}: Launch pressed with ${pressed}, then the payload edited to ${choice}, chunk held: ${brief(before)}`);
    data.release();
    const flown = await r.flies(name, (s) => s.vehicle.id === OTHER_VEHICLE, `the mission pressed (${OTHER_VEHICLE} with ${pressed})`);
    if (!flown) return;
    t.log(`${name}: flies ${brief(flown)}; the setup holds ${await setup()}`);
    t.check(flown.satellite.id === pressed, `${name}: expected the mission pressed to fly (payload "${pressed}"), the flight carries "${flown.satellite.id}" (the edit made while it waited was "${choice}")`);
    t.check(await setup() === choice, `${name}: expected the edit held in the setup for the next launch (payload "${choice}"), the setup has "${await setup()}"`);
  });

  // 4. the worker fails while a mission plays; a Launch of another mission while the fallback's data load
  name = 'step 4 (Launch of another mission while the fallback waits)';
  // any value but "inline" is the default, the worker
  await step(t, app, name, { query: '?physics=worker&step=4', hash: '#/launch/engineer', worker: true }, async ({ data, script }) => {
    if (!await r.waiting(script, name, "the flight worker's script")) return;
    await launchButton.waitFor();
    // the first mission is launched in the worker's session: playing, its worker's script not yet there
    await app.mcp('configure_mission', { vehicleId: FIRST_VEHICLE });
    if (!await press(t, app, launchButton, 'mouse', `${name}: Launch of the first mission`)) return;
    const first = await t.until(async () => { const s = await r.state(); return s.hasMission && s.playing ? s : null; }, { timeoutMs: RESPOND_MS });
    if (!t.check(first, `${name}: the first mission was not launched in the worker's session`)) return;
    t.check(first.performance?.physicsThread === 'worker' && first.vehicle.id === FIRST_VEHICLE,
      `${name}: expected the first mission (${FIRST_VEHICLE}) in the worker's session, found ${brief(first)}`);
    t.check(data.asked === 0, `${name}: the page asked for the flight-data chunk (${data.asked} requests) before its worker failed`);
    // the worker's script fails to load: the page gives the worker up and asks for the flight's data
    script.refuse();
    if (!await r.waiting(data, name, "the flight-data chunk (the fallback's)")) return;
    const second = await app.mcp('launch_mission', { vehicleId: OTHER_VEHICLE });
    const before = await r.nothingFlies(name, OTHER_VEHICLE);
    t.log(`${name}: the worker refused while ${first.vehicle.id} played, then a Launch of ${second.config.vehicleId}, chunk held: ${brief(before)}`);
    data.release();
    const flown = await r.flies(name, (s) => s.vehicle.id === OTHER_VEHICLE,
      `the mission launched while the fallback waited (${OTHER_VEHICLE}), not the failed session's (${first.vehicle.id})`);
    if (flown) t.log(`${name}: flies ${brief(flown)}`);
  });
}
