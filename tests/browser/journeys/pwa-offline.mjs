/**
 * The offline app in a real browser (roadmap U03): the service worker takes
 * the page, the network is cut, the page reloads and a mission flies from the
 * cache — the physics Web Worker included; every worker bundle and texture is
 * precached; and a new deploy is offered as a reload.
 *
 * The new deploy is a changed `sw.js`: served in memory by the runner's own
 * server (`override`), or — against an external server — written into the
 * file `DIST_SW` names and put back afterwards. With neither, that last check
 * is skipped, as before.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const smoke = false;
export const timeoutMs = 240_000;

export default async function pwaOffline(t) {
  const app = await t.open({ hash: '#/explore', viewport: { width: 960, height: 560 } });
  const { page, context } = app;
  await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const pre = names.find((n) => n.startsWith('orbitlab-precache-'));
    const cache = await caches.open(pre);
    return (await cache.keys()).map((r) => new URL(r.url).pathname);
  });
  t.log(`precached ${cached.length} files`);
  const has = (re, what) => t.check(cached.some((p) => re.test(p)), `${what} not precached`);
  has(/\/index\.html$/, 'index.html');
  has(/flight\.worker-[^/]+\.js$/, 'the physics worker');
  has(/tune\.worker-[^/]+\.js$/, 'the auto-tune worker');
  has(/attitude-tune\.worker-[^/]+\.js$/, 'the attitude-loop auto-tune worker');
  // the Monte Carlo worker (G05) is emitted the same way and precached with the rest
  for (const f of ['earth_atmos_2048.jpg', 'earth_atmos_4096.jpg', 'earth_clouds_4096.jpg', 'earth_lights_4096.jpg', 'earth_normal_2048.jpg', 'earth_specular_2048.jpg']) has(new RegExp(`textures/${f}$`), f);

  // offline: reload and fly
  await context.setOffline(true);
  await page.reload();
  await app.ready();
  const offlineFetch = await page.evaluate(async () => {
    const worker = [...performance.getEntriesByType('resource')].map((e) => e.name).find((n) => /tune\.worker/.test(n))
      ?? document.querySelector('script[type=module]')?.src;
    const r = await fetch(worker ?? './index.html');
    return r.ok;
  });
  t.check(offlineFetch, 'a precached script did not load offline');
  await app.mcp('launch_mission', {});
  await app.mcp('control_playback', { action: 'warp', warp: 10 });
  await page.waitForTimeout(12_000);
  const state = await app.mcp('read_flight_state', {});
  t.log('offline flight', JSON.stringify({ t: state.headTimeS, playing: state.playing }));
  // the countdown starts at T-10 s: past liftoff means the physics worker ran from the cache
  t.check(state.headTimeS > 0, `the flight did not run offline (head at T${state.headTimeS} s)`);
  await app.shot('offline');

  // a new deploy: a different sw.js is offered as a reload
  const distSw = t.server ? null : process.env.DIST_SW;
  if (!t.server && !distSw) { t.log('no server of our own and no DIST_SW: the update check is skipped'); app.checkErrors(); return; }
  await context.setOffline(false);
  const original = readFileSync(distSw ?? join(t.distDir, 'sw.js'), 'utf8');
  const redeployed = `${original}\n// redeployed ${Date.now()}\n`;
  if (t.server) t.server.override('sw.js', redeployed); else writeFileSync(distSw, redeployed);
  try {
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await page.waitForSelector('#pwa-toast .pwa-toast-action', { timeout: 60_000 });
    await app.shot('update');
    const before = await page.evaluate(() => navigator.serviceWorker.controller.scriptURL);
    // PWA acceptance deliberately keeps its full-load wait; the click must
    // not introduce an earlier independent navigation deadline.
    await Promise.all([page.waitForEvent('load', { timeout: 60_000 }), page.click('#pwa-toast .pwa-toast-action', { noWaitAfter: true })]);
    await app.ready();
    t.log('reloaded onto the new version', before !== null);
  } finally {
    if (t.server) t.server.override('sw.js', null); else writeFileSync(distSw, original);
  }
  app.checkErrors();
  // That page is done with. Left open, it went on drawing its scene through
  // the browser's one software GPU process while the page below started and
  // reloaded, which then waited on that process: the part below took 124 s
  // to over 190 s on Pages and its start timed out at 120 s (46602163366,
  // 46683789658); locally it takes about half as long with this page closed.
  await context.close();

  // AF-1 (M-PLATFORM-083): a tab opened on a first visit, with no worker in
  // control, is offered a new version with another precache; its Reload must
  // reload the page, whose old precache the new worker prunes.
  const first = await t.open({ hash: '#/explore', viewport: { width: 960, height: 560 } });
  await first.page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
  const failed = [];
  first.page.on('requestfailed', (r) => failed.push(new URL(r.url()).pathname));
  const versionOf = (code) => /\\"version\\":\\"([0-9a-f]+)\\"/.exec(code)?.[1];
  const oldVersion = versionOf(original);
  t.check(oldVersion, 'sw.js: the precache version was not found');
  const newVersion = `${oldVersion}0`;
  const nextBuild = original.replace(`\\"version\\":\\"${oldVersion}\\"`, `\\"version\\":\\"${newVersion}\\"`);
  if (t.server) t.server.override('sw.js', nextBuild); else writeFileSync(distSw, nextBuild);
  try {
    await first.page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await first.page.waitForSelector('#pwa-toast .pwa-toast-action', { timeout: 60_000 });
    const reloaded = first.page.waitForEvent('load', { timeout: 60_000 }).then(() => true, () => false);
    await first.page.click('#pwa-toast .pwa-toast-action', { noWaitAfter: true });
    t.check(await reloaded, 'a tab opened on a first visit did not reload when its Reload was pressed');
    await first.ready();
    const precaches = await first.page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith('orbitlab-precache-')));
    t.log('first-visit tab reloaded onto', JSON.stringify(precaches));
    t.check(precaches.length === 1 && precaches[0].endsWith(newVersion), `the old precache was not replaced: ${precaches.join(', ')}`);
    // a lazy page after the reload: its chunk comes from the new precache
    await first.goto('#/orbit/explore');
    t.check(failed.length === 0, `requests failed after the reload: ${failed.join(', ')}`);
  } finally {
    if (t.server) t.server.override('sw.js', null); else writeFileSync(distSw, original);
  }
  first.checkErrors();
}
