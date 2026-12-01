/**
 * AF-6 (M-LAUNCH-090): keys ask what is open.
 *
 * 1. In Explore, with a flight paused, each of the Work, Profile and Data
 *    dialogs (and Lifetime, when its button is there) is opened and `2`, `.`,
 *    ArrowRight and `h` are pressed: the camera, the warp, the time, the play
 *    state and the instrument card are what they were. The launch's keys
 *    belong to the page behind, not to a dialog over it.
 * 2. TORU's keys are taken only in Engineer, in the launch section, with no
 *    lessons page and no dialog: left in manual on a flight, it no longer
 *    swallows the arrow keys on the Orbit page.
 * 3. With the lessons page open and the section menu open, one Escape closes
 *    the menu and leaves the lessons page open.
 */
import { pausedFlightSettles } from './r2-flight-shell.mjs';

export const smoke = false;
export const timeoutMs = 300_000;

const snapshot = (page) => page.evaluate(() => {
  const o = window.orbitlab;
  return { cam: o.camMode, warp: o.activeWarp, playing: o.playing, cursor: o.player.cursor, live: o.player.live, hud: document.getElementById('hud')?.dataset.mode ?? null };
});

export default async function keysBehindDialogs(t) {
  // 1. the launch's keys behind a dialog
  {
    const app = await t.open({ hash: '#/launch/explore' });
    const { page } = app;
    await app.mcp('launch_mission', {});
    await t.until(async () => (await app.mcp('read_flight_state')).headTimeS > 2, { timeoutMs: 60_000 });
    await app.mcp('control_playback', { action: 'pause' });
    // The live cursor follows the recorded head only in the app's next frame,
    // and a worker reply asked for before the pause may still arrive after it
    // (pausedFlightSettles waits for both). A fixed 500 ms was shorter than a
    // frame on the runners' software GPU: the state compared against was taken
    // before that frame, which came while the first dialog was open, so the
    // cursor moved 0.5 s to the head "behind the dialog" with no key reaching
    // the page (Pages 46534965386, 46683789658).
    await pausedFlightSettles(t, app);
    const openers = [
      ['Work', '#btn-work', '#work-dialog'],
      ['Profile', '#btn-profile', '#profile-dialog'],
      ['Data sources', '#btn-data-mode', 'dialog.data-dialog'],
      ['Lifetime', '#btn-orbit-lifetime', 'dialog.lifetime-dialog'],
    ];
    for (const [name, opener, dialog] of openers) {
      const btn = page.locator(opener);
      if (!(await btn.isVisible().catch(() => false))) { t.log(`${name}: no visible opener here, skipped`); continue; }
      const before = await snapshot(page);
      await btn.click();
      if (!t.check(await t.until(() => page.evaluate((d) => !!document.querySelector(`${d}[open]`), dialog), { timeoutMs: 10_000 }), `${name}: the dialog did not open`)) continue;
      for (const key of ['2', '.', 'ArrowRight', 'h']) await page.keyboard.press(key);
      await page.waitForTimeout(300);
      const after = await snapshot(page);
      t.check(JSON.stringify(after) === JSON.stringify(before), `${name}: keys pressed in the dialog changed the flight behind it: ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
      t.log(`${name}: ${JSON.stringify(after)}`);
      await page.keyboard.press('Escape');
      await t.until(() => page.evaluate((d) => !document.querySelector(`${d}[open]`), dialog), { timeoutMs: 10_000 });
    }
    app.checkErrors();
    await app.context.close();
  }

  // 2. TORU left in manual does not take the Orbit page's arrows
  {
    const app = await t.open({ hash: '#/launch/engineer' });
    const { page } = app;
    // TORU as a crewed docking leaves it: its panel shown, manual, live
    await page.evaluate(() => {
      const c = window.orbitlab.toruControls;
      c.host.hidden = false; c.manual = true; c.live = true;
    });
    await page.evaluate(() => { location.hash = '#/orbit/explore'; });
    await page.waitForTimeout(1000);
    const reached = await page.evaluate(() => new Promise((resolve) => {
      const seen = (e) => { document.removeEventListener('keydown', seen); resolve(e.key); };
      document.addEventListener('keydown', seen);
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      setTimeout(() => resolve(null), 500);
    }));
    t.check(reached === 'ArrowRight', 'Orbit page: TORU, left in manual, swallowed ArrowRight before the page could see it');
    // and in Engineer, on the launch, it still takes them
    await page.evaluate(() => { location.hash = '#/launch/engineer'; });
    await page.waitForTimeout(1000);
    const taken = await page.evaluate(() => {
      const c = window.orbitlab.toruControls;
      c.host.hidden = false; c.manual = true; c.live = true;
      const e = new KeyboardEvent('keydown', { key: 'w', bubbles: true, cancelable: true });
      document.body.dispatchEvent(e);
      return e.defaultPrevented;
    });
    t.check(taken, 'Engineer launch: TORU in manual no longer takes W');
    app.checkErrors();
    await app.context.close();
  }

  // 3. one Escape closes the section menu, not the lessons page under it
  {
    const app = await t.open({ hash: '#/lessons' });
    const { page } = app;
    await page.locator('.lesson-catalog').waitFor({ state: 'visible', timeout: 30_000 });
    const toggle = page.locator('#section-nav button[data-nav-toggle]').first();
    await toggle.click();
    const menuOpen = () => page.evaluate(() => !!document.querySelector('#section-nav button[data-nav-toggle][aria-expanded="true"]'));
    t.check(await t.until(menuOpen, { timeoutMs: 5000 }), 'the section menu did not open');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    t.check(!(await menuOpen()), 'Escape did not close the section menu');
    t.check(await page.evaluate(() => !!document.body.dataset.lessonsPage), 'one Escape closed the lessons page as well as the menu');
    app.checkErrors();
    await app.context.close();
  }
}
