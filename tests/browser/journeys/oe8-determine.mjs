/** OE-8: one object's orbit fitted to positions from its element set, then to a table of observations from one site. */
export const timeoutMs = 480_000;

const BAD_LINE = 'site Bangkok 13.736 100.523 10\n2026-12-18T01:00:00Z Bangkok azel 12 x 0.006 0.006';

export default async function determine(t) {
  for (const [lang, width, title, words] of [
    ['th', 1366, 'หาวงโคจรจากข้อมูลสังเกต', {
      changed: 'เปลี่ยนค่าแล้ว กดคำนวณเพื่อดูผลใหม่', stopped: 'หยุดแล้ว เลือกคำนวณเพื่อเริ่มใหม่',
      values: 'จำนวนค่าไม่ครบหรือความคลาดเคลื่อนไม่เกิน 0', parse: 'อ่านตารางไม่ได้ที่บรรทัด 2: มีค่าที่ไม่ใช่ตัวเลข', angles: 'มุม', range: 'ระยะทาง',
    }],
    ['en', 1024, 'Orbit from observations', {
      changed: 'Settings changed. Run again to see the new results.', stopped: 'Stopped. Run again to restart.',
      values: 'Missing values, or a 1σ not above 0', parse: 'The table cannot be read at line 2: Not a number', angles: 'Angles', range: 'Range',
    }],
    ['ru', 320, 'Орбита по наблюдениям', {
      changed: 'Параметры изменены. Запустите расчёт ещё раз.', stopped: 'Расчёт остановлен. Можно запустить заново.',
      values: 'Не хватает значений или 1σ не больше 0', parse: 'Таблица не читается в строке 2: Не число', angles: 'Углы', range: 'Дальность',
    }],
  ]) {
    const { page, context, checkErrors, shot } = await t.open({
      hash: '#/orbit/engineer', lang, viewport: { width, height: width === 320 ? 640 : 850 }, touch: width === 320,
      contextOptions: lang === 'en' ? { serviceWorkers: 'block' } : {},
    });
    try {
      const check = (v, message) => t.check(v, lang + ' · ' + message);
      const jobs = [];
      page.on('worker', w => {
        if (!w.url().includes('oe-tools.worker-')) return;
        const job = { ended: false };
        jobs.push(job);
        w.on('close', () => { job.ended = true; });
      });
      const ended = async () => {
        for (let i = 0; i < 50 && !jobs.every(job => job.ended); i++) await page.waitForTimeout(100);
        return jobs.every(job => job.ended);
      };
      await page.locator('.pg-mode').last().click();
      const open = page.getByRole('button', { name: title, exact: true });
      await open.waitFor({ timeout: 60_000 });
      check(!jobs.length, 'started a job before opening the tool');
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
        await context.setOffline(true);
      }
      const requests = [];
      if (lang === 'en') {
        await page.route('**/assets/oe8-panel-*.js*', route => {
          requests.push(route.request().url());
          return requests.length === 1 ? route.abort() : route.continue();
        });
        // The minimum Chromium version lacks both AbortSignal members.
        await page.evaluate(() => {
          delete AbortSignal.prototype.throwIfAborted;
          delete AbortSignal.prototype.reason;
        });
      }
      await open.click();
      const modal = page.getByRole('dialog', { name: title });
      const find = q => modal.locator(q);
      const result = find('article'), chart = find('.chart svg'), go = find('.go'), status = find('.status');
      const area = find('textarea.observations');
      const text = q => find(q).textContent();
      const fits = async () => check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), 'horizontal overflow');
      const shown = () => find('article:not([hidden]) .chart svg').waitFor({ timeout: 120_000 });
      if (lang === 'en') {
        const retry = find('.dialog-body button');
        await retry.waitFor();
        await retry.press('Enter');
        await shown();
        check(requests.length === 2 && requests[0] !== requests[1], 'retry used a failed address');
      }

      // The element set: the first run starts by itself, 6 h every 10 minutes with a 1σ of 1000 m.
      await shown();
      check(jobs.length === 1, 'the first run did not take one job: ' + jobs.length);
      check(await find('select.origin').evaluate(s => s.selectedIndex === 0) && await find('input.sigma').inputValue() === '1000',
        'the first run is not from the element set with a 1σ of 1000 m');
      const verdict = await text('.verdict');
      check(verdict.trim().length > 0 && await find('.verdict').evaluate(b => !b.classList.contains('bad')), 'no usable verdict: ' + verdict);
      check(await find('.one-pass').isHidden() && await find('.misfit').isHidden(), 'a one-pass or misfit box on positions over 6 h');
      check(await find('.cards b').count() === 3 && (await find('.cards b').allTextContents()).every(s => / k?m$/.test(s) && parseFloat(s) > 0),
        'expected three cards');
      check(await chart.locator('circle').count() === 37 * 3, 'expected 37 positions of three numbers in the plot');
      check((await find('table.state td').allTextContents()).length === 6 && (await find('table.state td').allTextContents()).every(s => Number.isFinite(Number(s))),
        'expected the state table');
      check((await text('.counts')).startsWith('37 · ') && (await text('.provenance')).includes('DOP853'), 'missing counts or provenance');
      await fits();
      await shot(lang + '-set');
      if (lang === 'th') {
        // The plot is drawn again at its box's new width.
        const before = await chart.getAttribute('viewBox');
        await page.setViewportSize({ width: 1024, height: 850 });
        await page.waitForFunction(() => {
          const box = document.querySelector('.oe8 .chart');
          return box && box.querySelector('svg')?.getAttribute('viewBox') === `0 0 ${Math.max(300, Math.round(box.clientWidth))} 220`;
        }, null, { timeout: 10_000 });
        check(await chart.getAttribute('viewBox') !== before, 'the plot was not drawn again at its new width');
        await page.setViewportSize({ width, height: 850 });
      }

      // A changed input clears the result and says so; a 1σ of 0 is refused in words and starts no job.
      await find('input.sigma').fill('900');
      // While typing already: cleared on leaving the field, the layout moved Run from under the press that left it.
      check(await result.isHidden() && await status.textContent() === words.changed, 'typing left the old result');
      await find('select.every').selectOption({ index: 2 });
      check(await result.isHidden() && await status.textContent() === words.changed, 'a changed input left the old result');
      await find('input.sigma').fill('0');
      await go.click();
      check(await result.isHidden() && await status.textContent() === words.values && jobs.length === 1 && await ended(), 'accepted a 1σ of 0');
      await find('input.sigma').fill('1000');

      // A table with a bad line names it and fits nothing.
      await find('select.origin').selectOption({ index: 1 });
      check(await find('.from-set').isHidden() && await area.isVisible() && !await find('input.apparent').isChecked(), 'the table is not shown, or apparent is on');
      await area.fill(BAD_LINE);
      await go.click();
      await status.filter({ hasText: words.parse }).waitFor({ timeout: 60_000 });
      check(await status.textContent() === words.parse && await result.isHidden() && jobs.length === 2 && await ended(), 'the bad line was not named: ' + await status.textContent());

      // The example from Bangkok, angles and range, written and fitted.
      if (!await find('details.example').evaluate(d => d.open)) await find('details.example summary').click();
      check(await find('select.site').evaluate(s => s.selectedIndex === 0) && await find('input.k-azel').isChecked()
        && await find('input.k-range').isChecked() && !await find('input.k-rate').isChecked(), 'the example does not start from Bangkok with angles and range');
      await find('details.example button').click();
      await page.waitForFunction(() => document.querySelector('.oe8 textarea.observations').value.startsWith('# '), null, { timeout: 120_000 });
      check(await status.textContent() === words.changed && await result.isHidden(), 'the written example left a result or no word');
      const lines = (await area.inputValue()).trim().split('\n');
      check(lines[1] === 'site Bangkok 13.736 100.523 10' && lines.slice(2).every(l => / Bangkok (azel|range) /.test(l)), 'unexpected example lines');
      await go.click();
      await shown();
      const kinds = await text('.counts');
      check(kinds.startsWith(lines.length - 2 + ' · ') && kinds.includes(words.angles + ' ') && kinds.includes(words.range + ' '),
        'the counts do not name the example\'s kinds: ' + kinds);
      check(await find('.legend span').count() === 2 && await find('.one-pass').isHidden(), 'expected a legend of two kinds and more than one pass');
      check(await find('.verdict').evaluate(b => !b.classList.contains('bad')), 'the example gave no usable verdict: ' + await text('.verdict'));
      await fits();
      await shot(lang + '-table');

      // The live test of 2026-12-23: with one wrong row the answer was still titled an orbit found. Now it is not, and the row is named (in one language: tests/oe8-panel.test.ts holds the words of all).
      if (lang === 'th') {
        const row = lines[lines.length - 1].split(' ');
        row[3] = String(Number(row[3]) + 100);
        const wrong = [...lines.slice(0, -1), row.join(' ')].join('\n');
        await area.fill(wrong);
        await go.click();
        await shown();
        check(await find('.verdict').evaluate(b => b.classList.contains('weak')) && await text('.verdict') !== verdict && await find('.misfit').isVisible(),
          'an answer the data do not agree with is titled ' + await text('.verdict'));
        check((await text('.odd')).includes(row[0].replace('Z', '') + ' Bangkok range'), 'the wrong row was not named: ' + await text('.odd'));
        await fits();
        await shot('wrong-row');
        // An example does not lose what was typed: a button brings it back, and it is there when the dialog is opened again.
        await find('details.example button').click();
        await page.waitForFunction(v => document.querySelector('.oe8 textarea.observations').value.trim() === v, lines.join('\n'), { timeout: 120_000 });
        await find('.undo').click();
        check(await area.inputValue() === wrong && await status.textContent() === words.changed && await result.isHidden(), 'the table typed was not brought back');
        await page.keyboard.press('Escape');
        await modal.waitFor({ state: 'detached' });
        await open.click();
        await shown();
        check(await area.inputValue() === wrong && await find('select.origin').evaluate(s => s.selectedIndex === 0), 'closing the dialog lost the table');
      }

      // Stop ends a run in flight, and so does closing the dialog.
      await find('select.origin').selectOption({ index: 0 });
      await find('select.span').selectOption({ index: 2 });
      await find('select.every').selectOption({ index: 0 });
      const before = jobs.length;
      await go.click();
      for (let i = 0; i < 50 && jobs.length === before; i++) await page.waitForTimeout(100);
      check(await go.evaluate(b => b.classList.contains('stop')) && await find('fieldset').first().evaluate(f => f.disabled), 'a run in flight did not offer Stop');
      await go.click();
      check(await status.textContent() === words.stopped && await result.isHidden() && await find('progress').isHidden()
        && await go.evaluate(b => !b.classList.contains('stop')), 'Stop left the run on screen');
      check(jobs.length === before + 1 && await ended(), 'Stop did not end the worker');
      await go.click();
      for (let i = 0; i < 50 && jobs.length === before + 1; i++) await page.waitForTimeout(100);
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      check(await open.evaluate(b => b === document.activeElement), 'focus lost on close');
      check(jobs.length === before + 2 && await ended(), 'closing the dialog left a worker running');
      checkErrors();
    } finally { await context.close(); }
  }
}
