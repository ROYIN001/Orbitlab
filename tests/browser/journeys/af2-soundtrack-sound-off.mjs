/**
 * AF-2 (M-LAUNCH-088): the Soyuz broadcast (3.6 MB, kept out of the precache
 * by D-7) is not fetched while the sound is off. The Soyuz MS-27 launch is
 * started from the Watch list with the sound off, as a first visit has it; no
 * request for the recording is made while it flies. Turning the sound on
 * fetches it and the recording plays.
 */
export const smoke = false;
export const timeoutMs = 240_000;

const MP3 = /\/audio\/soyuz-ms-27-nasa\.mp3$/;

export default async function soundtrackSoundOff(t) {
  // no worker: every request reaches the page's own network log
  const app = await t.open({ hash: '#/launch/watch', contextOptions: { serviceWorkers: 'block' } });
  const { page } = app;
  const asked = [];
  page.on('request', (r) => { if (MP3.test(new URL(r.url()).pathname)) asked.push(r.url()); });

  const pressed = () => page.locator('#btn-sound').getAttribute('aria-pressed');
  t.check(await pressed() === 'false', 'the sound is not off on a first visit');

  const pick = page.locator('.watch-picker .watch-mission[data-mission="soyuzIss"]');
  if (!(await pick.isVisible().catch(() => false))) await page.locator('.watch-missions-btn').click();
  await pick.click();
  const flying = await t.until(async () => (await app.mcp('read_flight_state')).playing, { timeoutMs: 60_000 });
  if (!t.check(flying, 'the Soyuz MS-27 launch did not start')) return;
  // the countdown and liftoff, sound off: the player would have fetched at once
  await page.waitForTimeout(8_000);
  t.check(asked.length === 0, `the broadcast was requested with the sound off: ${asked.join(', ')}`);
  t.log('requests with the sound off', asked.length);

  await page.locator('#btn-sound').click();
  t.check(await pressed() === 'true', 'the sound button did not turn the sound on');
  const fetched = await t.until(() => asked.length > 0, { timeoutMs: 20_000 });
  t.check(fetched, 'turning the sound on did not request the broadcast');
  const sounding = await t.until(() => page.evaluate(() => window.orbitlab.soundtrack.sounding), { timeoutMs: 30_000 });
  t.check(sounding, 'the broadcast did not play once the sound was on');
  t.log('requests with the sound on', asked.length, 'playing', !!sounding);
  app.checkErrors();
}
