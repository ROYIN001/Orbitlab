/**
 * AF-7 (M-LEARNING-077, M-ORBIT-070): one failed load of a lazy chunk leaves
 * nothing dead. Each chunk is refused once (a stale deploy, a dropped
 * connection); Chromium fetches a failed dynamic import again (the report's
 * experiment), so the app must ask again rather than keep the refusal.
 *
 * - The placement test (`assessment-view`): refused on the test page itself,
 *   the page says it could not load and offers a reload; back to the
 *   catalogue and to the test again, the test opens. Refused by the
 *   catalogue's quiet summary load, the test page opens afterwards.
 * - The re-entry case studies (`solar-daily`): refused once, NAPA-2's case
 *   ends as failed with the reason (its button comes back); run again, it
 *   gives its prediction.
 *
 * No unhandled rejection reaches the page in any of these.
 */
export const smoke = false;
export const timeoutMs = 300_000;

const ASSESSMENT = /\/assets\/assessment-view-[^/]+\.js$/;
const SOLAR = /\/assets\/solar-daily-[^/]+\.js$/;

/** Refuse the first request for `pattern`; count every request. */
async function refuseOnce(page, pattern) {
  const s = { asked: 0 };
  await page.route((url) => pattern.test(url.pathname), (route) => {
    s.asked++;
    return s.asked === 1 ? route.abort('internetdisconnected') : route.continue();
  });
  return s;
}

export default async function chunkRetry(t) {
  // 1. the test page itself meets the refusal
  {
    // opened away from the lessons, so nothing has loaded the test's chunk yet
    const app = await t.open({ hash: '#/orbit/explore', contextOptions: { serviceWorkers: 'block' } });
    const { page } = app;
    const s = await refuseOnce(page, ASSESSMENT);
    await page.evaluate(() => { location.hash = '#/lessons/test'; });
    const note = await t.until(async () => (await page.locator('.lesson-note.fail[role="alert"]').count()) > 0, { timeoutMs: 20_000 });
    t.check(note, 'test page: no "could not be loaded" line after a refused load');
    t.check(await page.getByRole('button', { name: 'Reload', exact: true }).count() > 0, 'test page: no Reload button beside the failure');
    await page.evaluate(() => { location.hash = '#/lessons'; });
    await page.waitForTimeout(500);
    await page.evaluate(() => { location.hash = '#/lessons/test'; });
    const opened = await t.until(async () => (await page.locator('.assess-body, .assess-question, .assess-actions').count()) > 0, { timeoutMs: 30_000 });
    t.check(opened, `test page: the test did not open on the second visit (requests for the chunk: ${s.asked})`);
    t.log('test page: chunk requested', s.asked, 'times; opened', opened);
    app.checkErrors();
    await app.context.close();
  }

  // 2. the catalogue's quiet summary load meets the refusal; the test opens later
  {
    const app = await t.open({ hash: '#/orbit/explore', contextOptions: { serviceWorkers: 'block' } });
    const { page } = app;
    const s = await refuseOnce(page, ASSESSMENT);
    await page.evaluate(() => { location.hash = '#/lessons'; });
    await t.until(() => s.asked > 0, { timeoutMs: 20_000 });
    await page.waitForTimeout(500);
    await page.evaluate(() => { location.hash = '#/lessons/test'; });
    const opened = await t.until(async () => (await page.locator('.assess-body, .assess-question, .assess-actions').count()) > 0, { timeoutMs: 30_000 });
    t.check(opened, `catalogue summary refused: the test did not open afterwards (requests for the chunk: ${s.asked})`);
    app.checkErrors();
    await app.context.close();
  }

  // 3. the solar history behind the re-entry cases
  {
    const app = await t.open({ hash: '#/orbit/explore', contextOptions: { serviceWorkers: 'block' } });
    const { page } = app;
    const s = await refuseOnce(page, SOLAR);
    const run = () => page.evaluate(async () => {
      const sky = window.orbitlab.playground.sky;
      let threw = null;
      try { await sky.runNapaCase(); } catch (e) { threw = String(e?.message ?? e); }
      const slot = sky.results.napaCase;
      return { threw, state: slot.state, reason: slot.reason, predicted: !!slot.result };
    });
    const first = await run();
    t.log('NAPA-2 after a refused load', JSON.stringify(first));
    t.check(first.threw === null, `NAPA-2: the run rejected (${first.threw})`);
    t.check(first.state === 'failed' && first.reason.length > 0, `NAPA-2: the case is "${first.state}" after a refused load, not failed with a reason`);
    const second = await run();
    t.log('NAPA-2 run again', JSON.stringify(second));
    t.check(second.state === 'done' && second.predicted, `NAPA-2: run again, the case is "${second.state}" (requests for the chunk: ${s.asked})`);
    app.checkErrors();
    await app.context.close();
  }
}
