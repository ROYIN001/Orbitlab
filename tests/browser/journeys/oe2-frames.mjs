/** A real Sky selection, with a moving clock and one frozen reading. */
export const timeoutMs = 360_000;

export default async function frames(t) {
  for (const [lang, width, title] of [
    ['en', 1024, 'Reference frames and time'],
    ['th', 1280, 'กรอบอ้างอิงและเวลา'],
    ['ru', 320, 'Системы отсчёта и время'],
  ]) {
    const app = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height: 700 }, touch: width === 320 });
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
      await trigger.click();
      const modal = page.getByRole('dialog', { name: title });
      const grid = modal.locator('.oe-grid');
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
      app.checkErrors();
    } finally { await context.close(); }
  }
}
