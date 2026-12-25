/**
 * S20-LV, LV-3b: Launch on a computer first searches for the mission's own ascent and flies it; the search can be passed
 * over; a phone searches only when asked, and says so when the rocket's standard ascent would miss the orbit.
 */
import { press } from '../harness.mjs';

export const timeoutMs = 600_000;

const h2a = { vehicleId: 'h2a202', satelliteId: 'cubesats', siteId: 'tanegashima', orbitId: 'sso', payloadMassKg: 2000, physicsModel: 'pointMass' };

export default async function designedAscent(t) {
  const launchOf = (page) => page.locator('#setup .launch-button');
  const boxOf = (page) => page.locator('#setup .design-box');
  const flying = (app) => t.until(async () => (await app.mcp('read_flight_state')).headTimeS > 0, { timeoutMs: 60_000, intervalMs: 500 });

  {
    const app = await t.open({ hash: '#/launch/explore' });
    const { page } = app;
    await launchOf(page).waitFor();
    await app.mcp('configure_mission', h2a);
    if (!await press(t, app, launchOf(page), 'mouse', 'Launch')) return;
    t.check(await t.until(() => boxOf(page).locator('.design-progress').isVisible(), { timeoutMs: 10_000 }), 'Launch did not start the search');
    t.check(await launchOf(page).isDisabled(), 'Launch can be pressed again during the search');
    await app.shot('desktop-searching');
    // the search takes 43 to 50 s in a browser, more on a slow runner; the countdown has its own minute after it
    t.check(await t.until(async () => !await boxOf(page).locator('.design-progress').isVisible(), { timeoutMs: 240_000, intervalMs: 500 }), 'the search did not end');
    t.check(await flying(app), 'the flight did not start when the search ended');
    const note = await page.locator('#setup details[data-section="guidance"]').textContent();
    t.check(/designed for the mission/.test(note ?? ''), `the setup does not say the ascent was designed: ${note}`);
    await app.shot('desktop-flying');
    app.checkErrors();
    await app.context.close();
  }
  {
    const app = await t.open({ hash: '#/launch/engineer' });
    const { page } = app;
    await launchOf(page).waitFor();
    await app.mcp('configure_mission', h2a);
    if (!await press(t, app, launchOf(page), 'mouse', 'Launch')) return;
    if (!await press(t, app, boxOf(page).getByRole('button', { name: 'Skip and launch' }), 'mouse', 'Skip and launch')) return;
    t.check(await flying(app), 'the flight did not start when the search was passed over');
    const note = await page.locator('#setup details[data-section="guidance"]').textContent();
    t.check(!/designed for the mission/.test(note ?? ''), 'a flight whose search was passed over says it was designed');
    app.checkErrors();
    await app.context.close();
  }
  {
    const app = await t.open({ hash: '#/launch/explore', viewport: 'phone-390x844', touch: true });
    const { page } = app;
    await launchOf(page).waitFor({ state: 'attached' });
    await app.mcp('configure_mission', { ...h2a, payloadMassKg: 3000 });
    const find = boxOf(page).getByRole('button', { name: 'Find this mission’s ascent' });
    t.check(await t.until(async () => (await find.count()) === 1, { timeoutMs: 10_000 }), 'the phone does not offer the search');
    // a load the standard ascent does not bring to its orbit: Launch says so once, then does as it is told
    await app.mcp('configure_mission', { ...h2a, orbitId: 'iss', payloadMassKg: 9000 });
    await launchOf(page).scrollIntoViewIfNeeded();
    if (!await press(t, app, launchOf(page), 'touch', 'Launch')) return;
    t.check(await t.until(() => boxOf(page).locator('.warn').isVisible(), { timeoutMs: 30_000 }), 'the phone does not say that the standard ascent misses');
    await app.shot('phone-warning');
    t.check((await app.mcp('read_flight_state')).headTimeS <= 0, 'the flight started on the first press');
    if (!await press(t, app, launchOf(page), 'touch', 'Launch again')) return;
    t.check(await flying(app), 'the second press did not launch');
    app.checkErrors();
  }
}
