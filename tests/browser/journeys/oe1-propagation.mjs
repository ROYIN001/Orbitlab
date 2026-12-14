/** A frozen Sky reading, a new computation and a scrub across all three models. */
export const timeoutMs = 240_000;

export default async function propagation(t) {
  for (const [lang, width, title] of [
    ['th', 1280, 'เปรียบเทียบการคำนวณวงโคจร'],
    ['en', 1024, 'Compare orbit predictions'],
    ['ru', 320, 'Сравнение прогнозов орбиты'],
  ]) {
    const app = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height: 840 }, touch: width === 320 });
    const { page, context } = app;
    try {
      const jobs = [];
      page.on('worker', w => { if (w.url().includes('oe-tools.worker-')) jobs.push(w.url()); });
      await page.locator('.pg-mode').last().click();
      const trigger = page.getByRole('button', { name: title, exact: true });
      await trigger.waitFor({ timeout: 60_000 });
      t.check(!jobs.length, lang + ' started a job before opening the tool');
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
        await context.setOffline(true);
      }
      await trigger.click();
      const modal = page.getByRole('dialog', { name: title });
      const result = modal.locator('article');
      const chart = result.locator('.chart svg');
      const stamp = result.locator('time');
      const slider = result.locator('input');
      const cards = result.locator('.cards button');
      await chart.waitFor({ timeout: 30_000 });
      const start = await result.locator('.info').textContent();
      const end = await stamp.textContent();
      t.check(await slider.getAttribute('max') === '360', lang + ' 361 one-minute samples');
      await slider.press('Home');
      const first = await stamp.textContent();
      t.check(Date.parse(end) - Date.parse(first) === 21600000, lang + ' wrong span');
      t.check((await cards.locator('b').allTextContents()).join('/') === '0 m/0 m', lang + ' different initial state');
      t.check(await result.locator('tbody tr').evaluateAll(rows => rows.length === 6 && rows.every(r =>
        new Set([...r.cells].slice(1).map(c => c.textContent)).size === 1)), lang + ' mismatched vectors');
      await slider.press('ArrowRight');
      t.check(Date.parse(await stamp.textContent()) - Date.parse(first) === 60000, lang + ' sample step');
      await slider.press('End');
      await cards.last().click();
      t.check(await cards.last().getAttribute('aria-pressed') === 'true' && await stamp.textContent() === end
        && jobs.length === 1, lang + ' comparing models changed the sample or started another worker');
      t.check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), lang + ' horizontal overflow');
      await app.shot(lang);
      await modal.locator('select.gravity').selectOption({ index: 0 });
      t.check(await result.isHidden(), 'changed settings still show stale results');
      for (const input of await modal.locator('.toggle input').all()) await input.uncheck();
      await modal.locator('.go').click();
      await chart.waitFor();
      t.check(await result.locator('.info').textContent() === start && await stamp.textContent() === end, lang + ' lost frozen reading');
      t.check(await cards.first().locator('b').evaluate(b => b.textContent.endsWith('µm') || b.textContent === '0 m'),
        lang + ' point mass differs from Kepler by a millimetre or more');
      if (lang === 'en') await lifecycle(t, page, modal);
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      t.check(await trigger.evaluate(b => b === document.activeElement), lang + ' opener lost focus');
      if (lang === 'en') t.check(await page.evaluate(() => window.oeJobs.at(-1).ended), 'close left worker running');
      app.checkErrors();
    } finally { await context.close(); }
  }
}

async function lifecycle(t, page, modal) {
  await page.evaluate(() => {
    window.oeJobs = [];
    window.Worker = class extends Worker {
      postMessage(data, ...args) {
        if (data.kind !== 'numerical') return super.postMessage(data, ...args);
        window.oeJobs.push(this);
        this.request = data;
        if (window.oeJobs.length === 3) super.postMessage(data, ...args);
        else this.onmessage({ data: { progress: 0.52 } });
      }
      terminate() { this.ended = true; super.terminate(); }
    };
  });
  const go = modal.locator('.go');
  await go.click();
  t.check(await modal.locator('progress').getAttribute('value') === '52', 'worker progress missing');
  await go.click();
  t.check(await page.evaluate(() => window.oeJobs[0].ended), 'Stop did not terminate');
  await go.click();
  await page.evaluate(() => window.oeJobs[1].dispatchEvent(new MessageEvent('messageerror')));
  t.check(await modal.locator('article').isHidden(), 'showed results on message error');
  await go.click();
  await modal.locator('article').waitFor();
  t.check(await page.evaluate(() => window.oeJobs[1].ended && window.oeJobs[1].request.jd === window.oeJobs[2].request.jd),
    'retry switched epochs');
  await modal.locator('.watch-btn').click();
  t.check(await page.evaluate(() => window.oeJobs[2].request.jd !== window.oeJobs[3].request.jd), 'refresh did not read Sky');
}
