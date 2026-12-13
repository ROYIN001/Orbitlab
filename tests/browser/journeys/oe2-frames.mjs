/** A real Sky selection, with a moving clock and one frozen reading. */
export const timeoutMs = 360_000;

export default async function frames(t) {
  for (const [lang, width, title] of [
    ['en', 1024, 'Reference frames and time'],
    ['th', 1280, 'กรอบอ้างอิงและเวลา'],
    ['ru', 320, 'Системы отсчёта и время'],
  ]) {
    const app = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height: 700 }, touch: width === 320,
      contextOptions: lang === 'en' ? { serviceWorkers: 'block' } : {} });
    const { page, context } = app;
    try {
      const loaded = [];
      page.on('worker', w => { if (w.url().includes('oe-tools.worker-')) loaded.push(w.url()); });
      await page.locator('.pg-mode').last().click();
      const trigger = page.getByRole('button', { name: title, exact: true });
      await trigger.waitFor({ timeout: 60_000 });
      t.check(loaded.length === 0, 'opening Sky started a conversion without user input');
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
        await context.setOffline(true);
      }
      const modal = page.getByRole('dialog', { name: title });
      const grid = modal.locator('.oe-grid');
      if (lang === 'en') await stalledImport(t, page, trigger, modal, grid);
      else await trigger.click();
      await grid.waitFor({ timeout: 30_000 });
      const time = modal.locator('time').first();
      const first = await time.getAttribute('datetime');
      t.check(await modal.locator('time').count() === 4 && !!first, lang + ' missing clocks');
      const point = await modal.locator('dl').textContent();
      const frames = modal.locator('.oe-frames button');
      t.check(await frames.first().getAttribute('aria-pressed') === 'true', 'default should be GCRF');
      const positions = new Set();
      for (const label of ['GCRF', 'EME2000', 'TEME', 'ITRF']) {
        const button = modal.getByRole('button', { name: label, exact: true });
        if (label === 'EME2000') {
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
        } else await button.click();
        t.check(await button.evaluate(b => b === document.activeElement && b.getAttribute('aria-pressed') === 'true'), lang + ' frame focus ' + label);
        const values = await modal.locator('td').allTextContents();
        t.check(values.length === 6 && values.every(v => Number.isFinite(Number(v.replace('−', '-')))), lang + ' nonnumeric vector');
        positions.add(values.join(','));
        t.check(await time.getAttribute('datetime') === first && await modal.locator('dl').textContent() === point,
          lang + ' frame change moved the instant or subpoint');
        t.check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), lang + ' horizontal overflow');
      }
      t.check(positions.size === 4 && loaded.length === 1, lang + ' expected four distinct frames from one worker');
      await app.shot(lang + '-frames');
      await modal.locator('.watch-btn').first().click();
      await page.waitForFunction(stamp => {
        const now = document.querySelector('.oe2 time')?.dateTime;
        return now && now !== stamp;
      }, first, { timeout: 30_000 });
      t.check(await frames.last().getAttribute('aria-pressed') === 'true', lang + ' refresh lost selection');
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      t.check(await trigger.evaluate(b => document.activeElement === b), lang + ' opener did not regain focus');
      t.check(loaded.length === 2, lang + ' refresh should run exactly one new job');
      if (lang === 'en') await lifecycle(t, page, trigger, modal, grid);
      app.checkErrors();
    } finally { await context.close(); }
  }
}

// Hold two real module requests. Close the first dialog and time out the
// second. Release both only after the learner has a working third load.
async function stalledImport(t, page, trigger, modal, grid) {
  const pattern = /\/assets\/oe2-panel-[^/]+\.js(?:\?|$)/;
  const held = [], urls = [];
  await page.route(pattern, route => {
    urls.push(route.request().url());
    if (urls.length <= 2) held.push(route);
    else return route.continue();
  });
  const first = page.waitForRequest(pattern);
  await trigger.click();
  await first;
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'detached' });
  await trigger.click();
  await modal.getByRole('button', { name: 'Try again' }).click({ timeout: 55_000 });
  await grid.waitFor({ timeout: 30_000 });
  t.check(new Set(urls).size === 3, 'panel retry reused a pending request');
  const current = await grid.elementHandle();
  await Promise.all(held.map(async route => {
    const finished = page.waitForEvent('requestfinished', r => r === route.request());
    await route.continue();
    await finished;
  }));
  await page.waitForTimeout(500);
  t.check(await current.evaluate(el => el.isConnected), 'late import replaced a working panel');
}

async function lifecycle(t, page, trigger, modal, grid) {
  await trigger.click();
  await grid.waitFor();
  // Keep the real worker and its termination path. Hold messages until we
  // have verified cancellation and inject one failed delivery before retry.
  await page.evaluate(() => {
    window.jobs = [];
    window.Worker = class extends Worker {
      postMessage(data, ...args) {
        if (data?.kind !== 'frames') return super.postMessage(data, ...args);
        window.jobs.push({ worker: this, data });
        if (window.jobs.length === 3) super.postMessage(data, ...args);
      }
      terminate() { this.stopped = true; super.terminate(); }
    };
  });
  const refresh = modal.getByRole('button', { name: 'Use current Sky time' });
  await refresh.click();
  t.check(await grid.count() === 0, 'old values remained visible during refresh');
  await refresh.click();
  t.check(await page.evaluate(() => jobs[0].worker.stopped), 'superseded worker still running');
  await page.evaluate(() => jobs[1].worker.dispatchEvent(new MessageEvent('messageerror')));
  t.check(await grid.count() === 0, 'failed refresh left old values visible');
  await modal.getByRole('button', { name: 'Try again' }).click();
  await grid.waitFor();
  t.check(await page.evaluate(() => jobs[1].worker.stopped && JSON.stringify(jobs[1].data) === JSON.stringify(jobs[2].data)),
    'retry used a different reading');
  await refresh.click();
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'detached' });
  t.check(await page.evaluate(() => jobs[3].worker.stopped), 'close left worker running');
  for (const selector of ['#lang-select', '.pg-sky .pg-preset select']) {
    await page.locator('.pg-frames').click();
    await page.waitForFunction(() => window.jobs.at(-1)?.worker.stopped !== true);
    await page.locator(selector).first().evaluate(s => {
      s.selectedIndex = (s.selectedIndex + 1) % s.options.length;
      s.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.locator('dialog.oe2').waitFor({ state: 'detached' });
    t.check(await page.evaluate(() => jobs.at(-1).worker.stopped &&
      document.activeElement.matches('.pg-frames,.pg-facts-title')), selector + ' cancellation and focus');
  }
}
