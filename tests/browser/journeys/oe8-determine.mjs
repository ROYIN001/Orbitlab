/** OE-8: one object's orbit fitted to positions from its element set, then to a table of observations from one site. */
import { readFileSync } from 'node:fs';

export const timeoutMs = 480_000;

const station = readFileSync(new URL('../../fixtures/gp/iss.tle', import.meta.url));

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
      // While typing already: cleared on leaving the field, the layout moved Run from under the press that left it.
      await area.fill(lines.join('\n'));
      check(await result.isHidden() && await status.textContent() === words.changed, 'typing left the old result');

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
  await wrongRow(t);
}

/**
 * A table with one wrong row (the live test of 2026-12-23: its answer was titled an orbit found, and an example written
 * over it or a closed window lost it). It is told and the row named, and the table comes back, on the day of a stored set.
 */
async function wrongRow(t) {
  const { page, context, checkErrors, shot } = await t.open({ hash: '#/orbit/engineer', lang: 'th', viewport: { width: 1366, height: 850 }, fixedTime: new Date('2026-09-26T12:00:00Z') });
  try {
    const check = (v, message) => t.check(v, 'a table with a wrong row · ' + message);
    await page.locator('.pg-mode').last().click();
    const title = 'หาวงโคจรจากข้อมูลสังเกต', open = page.getByRole('button', { name: title, exact: true });
    await open.waitFor({ timeout: 60_000 });
    await page.locator('.pg-sky-import input[type=file]').setInputFiles({ name: 'station.tle', mimeType: 'text/plain', buffer: station });
    // the packaged catalogue's station is on the page already, under the same name
    await page.waitForFunction(() => document.querySelector('.pg-sky .pg-preset select')?.value === 'imported', null, { timeout: 30_000 });
    await open.click();
    const modal = page.getByRole('dialog', { name: title }), find = q => modal.locator(q);
    const area = find('textarea.observations'), undo = find('.undo'), apparent = find('input.apparent'), text = q => find(q).textContent();
    const shown = () => find('article:not([hidden]) .chart svg').waitFor({ timeout: 120_000 });
    const example = async before => {
      if (!await find('details.example').evaluate(d => d.open)) await find('details.example summary').click();
      await find('details.example button').click();
      await page.waitForFunction(v => { const { value } = document.querySelector('.oe8 textarea.observations'); return value.startsWith('# ') && value !== v; }, before, { timeout: 120_000 });
      return area.inputValue();
    };
    await shown();
    const found = await text('.verdict');
    await find('select.origin').selectOption({ index: 1 });
    check(await undo.isHidden(), 'a table to go back to before any was written');
    const good = await example('');
    check(await undo.isHidden(), 'an empty table to go back to');
    const lines = good.trim().split('\n'), row = lines[lines.length - 1].split(' ');
    row[3] = String(Number(row[3]) + 100);
    const wrong = [...lines.slice(0, -1), row.join(' ')].join('\n');
    await area.fill(wrong);
    await find('.go').click();
    await shown();
    check(await find('.verdict').evaluate(b => b.classList.contains('weak')) && await text('.verdict') !== found && await find('.misfit').isVisible(),
      'an answer the data do not agree with is titled ' + await text('.verdict'));
    check((await text('.odd')).includes(row[0].replace('Z', '') + ' Bangkok range'), 'the wrong row was not named: ' + await text('.odd'));
    await find('.verdict').scrollIntoViewIfNeeded();
    await shot('wrong-row');
    // The example takes the table's place, however often; closed and opened again, the window still has both, each once and with its switch.
    check(await example(wrong) === good && await undo.isVisible(), 'the example is not the one of before, or the table is gone');
    await undo.click();
    check(await area.inputValue() === wrong && await example(wrong) === good, 'the table of before was not brought back');
    await apparent.check();
    await page.keyboard.press('Escape');
    await modal.waitFor({ state: 'detached' });
    await open.click();
    await shown();
    await find('select.origin').selectOption({ index: 1 });
    check(await area.inputValue() === good && await apparent.isChecked(), 'closing the window lost the table or its switch');
    await undo.click();
    check(await area.inputValue() === wrong && !await apparent.isChecked() && await find('article').isHidden(), 'the table of before was not brought back as it was');
    await undo.click();
    check(await area.inputValue() === good && await apparent.isChecked(), 'the table taken away did not come round again');
    await undo.click();
    check(await area.inputValue() === wrong, 'a table is kept twice');
    checkErrors();
  } finally { await context.close(); }
}
