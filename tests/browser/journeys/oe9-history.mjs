/** OE-9: how long an object stays up, from its own element sets: pasted ones, two objects in one paste, and a file with a history. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
export const timeoutMs = 480_000;

// Real histories (section 11's development half): Aryabhata's last year but one, and Iridium 9's, which had an engine.
const half = JSON.parse(gunzipSync(readFileSync(new URL('../../fixtures/orbit/drag-history/development.json.gz', import.meta.url))));
const lines = (norad, lead) => half.objects.find(o => o.norad === norad).leads[lead].sets.map(s => `${s.line1}\n${s.line2}\n`).join('');
const FALLS = lines(7752, '1y'), REFUSED = lines(24838, '5y'), YEARS_BEFORE = lines(7752, '5y');

export default async function history(t) {
  for (const [lang, width, title, words] of [
    ['th', 1366, 'อายุวงโคจรจากประวัติ', {
      changed: 'เปลี่ยนค่าแล้ว กดคำนวณเพื่อดูผลใหม่', stopped: 'หยุดแล้ว เลือกคำนวณเพื่อเริ่มใหม่',
      empty: 'ยังไม่ได้วางประวัติ', unread: 'อ่านชุดค่าวงโคจรจากข้อความนี้ไม่ได้', down: /1992|2535/, refused: 'ทำนายจากประวัตินี้ไม่ได้',
    }],
    ['en', 1024, 'Lifetime from history', {
      changed: 'Settings changed. Run again to see the new results.', stopped: 'Stopped. Run again to restart.',
      empty: 'No history has been pasted yet', unread: 'No element set can be read from this text', down: /1992/, refused: 'No prediction can be made from this history',
    }],
    ['ru', 320, 'Срок жизни по истории', {
      changed: 'Параметры изменены. Запустите расчёт ещё раз.', stopped: 'Расчёт остановлен. Можно запустить заново.',
      empty: 'История ещё не вставлена', unread: 'В этом тексте нет читаемых наборов элементов', down: /1992/, refused: 'По этой истории прогноз невозможен',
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
      const started = async n => { for (let i = 0; i < 50 && jobs.length < n; i++) await page.waitForTimeout(100); return jobs.length === n; };
      await page.locator('.pg-mode').last().click();
      const open = page.getByRole('button', { name: title, exact: true });
      await open.waitFor({ timeout: 60_000 });
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
        await context.setOffline(true);
      }
      const requests = [];
      if (lang === 'en') {
        await page.route('**/assets/oe9-panel-*.js*', route => {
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
      const area = find('textarea.history-text'), object = find('select.object');
      const text = q => find(q).textContent();
      const fits = async () => {
        check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), 'horizontal overflow');
        check(await find('.chart').evaluate(b => b.querySelector('svg').getBoundingClientRect().bottom <= b.getBoundingClientRect().bottom + 1), 'the chart runs out of its box');
      };
      const shown = () => find('article:not([hidden]) .chart svg').waitFor({ timeout: 120_000 });
      if (lang === 'en') {
        const retry = find('.dialog-body button');
        await retry.waitFor();
        await retry.press('Enter');
        await area.waitFor();
        check(requests.length === 2 && requests[0] !== requests[1], 'retry used a failed address');
      }

      // The catalogue has one set of the object: the paste is offered, and nothing runs by itself.
      await area.waitFor();
      check(await find('select.origin').evaluate(s => s.selectedIndex === 1 && s.options[0].disabled) && await result.isHidden() && !jobs.length,
        'one set of the object was taken for a history');
      await go.click();
      check(await status.textContent() === words.empty && !jobs.length, 'an empty paste was not named: ' + await status.textContent());
      await area.fill('hello');
      await go.click();
      check(await status.textContent() === words.unread && !jobs.length, 'a paste with no set was not named: ' + await status.textContent());

      // Aryabhata, a year of sets: a window in 1991 and 1992, the sets and the expected day in the chart.
      await area.fill(FALLS);
      check(await object.isHidden(), 'a choice of objects for one object');
      await go.click();
      await shown();
      check(jobs.length === 1 && await ended(), 'the run did not take one job');
      const verdict = await text('.verdict');
      check(words.down.test(verdict) && await find('.verdict').evaluate(b => !b.classList.contains('bad')), 'unexpected verdict: ' + verdict);
      const cards = await find('.cards b').allTextContents();
      check(cards.length === 3 && cards.every(s => s.trim()) && new Set(cards).size === 3, 'expected three cards: ' + cards);
      check(await chart.locator('circle').count() === 37 + 1, 'expected 37 sets and the expected day in the chart');
      check((await text('.used')) === '37 / 37' && (await text('.b')).endsWith(lang === 'ru' ? 'м²/кг' : 'm²/kg') && (await text('.provenance')).includes('NRLMSISE-00'), 'missing details');
      await fits();
      await shot(lang + '-falls');
      if (lang === 'th') {
        // The chart is drawn again at its box's new width.
        const before = await chart.getAttribute('viewBox');
        await page.setViewportSize({ width: 1024, height: 850 });
        await page.waitForFunction(() => {
          const box = document.querySelector('.oe9 .chart');
          return box && box.querySelector('svg')?.getAttribute('viewBox') === `0 0 ${Math.max(300, Math.round(box.clientWidth))} 290`;
        }, null, { timeout: 10_000 });
        check(await chart.getAttribute('viewBox') !== before, 'the chart was not drawn again at its new width');
        await page.setViewportSize({ width, height: 850 });
      }

      check(await find('.chart').evaluate(b => {
        const svg = b.querySelector('svg').getBoundingClientRect(), inside = r => r.left >= svg.left - 1 && r.right <= svg.right + 1;
        const boxes = [...b.querySelectorAll('text')].map(e => e.getBoundingClientRect());
        return boxes.every(inside) && boxes.every((p, k) => boxes.every((q, j) => j <= k || p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top));
      }), 'labels of the chart run out of it or over each other');

      // Lines set in, as a mail quotes them, are read; a set that cannot be read is counted, not passed over.
      check(await find('.dropped').isHidden(), 'sets were said to be unreadable');
      await area.fill(FALLS.replace(/^/gm, '  ').trimEnd().slice(0, -20));
      check(await find('.dropped').isVisible() && /1/.test(await text('.dropped')), 'an unreadable set was passed over');
      await area.fill(FALLS);
      // While typing already: cleared on leaving the field, the layout moved Run from under the press that left it.
      check(await result.isHidden() && await status.textContent() === words.changed, 'typing left the old result');

      // A changed input clears the result and says so.
      await find('select.horizon').selectOption({ index: 1 });
      check(await result.isHidden() && await status.textContent() === words.changed, 'a changed input left the old result');

      // Within a year of its latest set it stays up: the answer is the day that ends, and that the day has gone by.
      await area.fill(YEARS_BEFORE);
      await find('select.horizon').selectOption({ index: 0 });
      await go.click();
      await shown();
      check(/1988|2531/.test(await text('.verdict')) && await find('.verdict').evaluate(b => b.classList.contains('weak')), 'a horizon long past was not said to be: ' + await text('.verdict'));

      // Two objects in one paste are kept apart; Iridium 9 is refused in words, with its sets still drawn.
      await area.fill(FALLS + REFUSED);
      check(await object.isVisible() && await object.locator('option').count() === 2, 'the two objects were not offered');
      await object.selectOption('24838');
      await go.click();
      await shown();
      const no = await text('.verdict');
      check(no.startsWith(words.refused + ': ') && await find('.verdict').evaluate(b => b.classList.contains('bad')), 'Iridium 9 was not refused: ' + no);
      check((await text('.advice')).trim().length > 0 && await find('.cards').isHidden() && await chart.locator('circle').count() > 20, 'a refusal with cards, without advice or without its sets');
      check((await text('.oe-source')).includes('#24838'), 'the source does not name the object chosen');
      await fits();
      await shot(lang + '-refused');

      // Stop ends a run in flight, and so does closing the dialog.
      const before = jobs.length;
      await object.selectOption('7752');
      check(await result.isHidden() && await status.textContent() === words.changed, 'another object left the old result');
      await go.click();
      check(await started(before + 1), 'no job for the second object');
      check(await go.evaluate(b => b.classList.contains('stop')) && await find('fieldset').first().evaluate(f => f.disabled), 'a run in flight did not offer Stop');
      await go.click();
      check(await status.textContent() === words.stopped && await result.isHidden() && await find('progress').isHidden()
        && await go.evaluate(b => !b.classList.contains('stop')), 'Stop left the run on screen');
      check(await ended(), 'Stop did not end the worker');
      await go.click();
      check(await started(before + 2), 'no job after Stop');
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      check(await open.evaluate(b => b === document.activeElement), 'focus lost on close');
      check(await ended(), 'closing the dialog left a worker running');

      // What was pasted is there again when the tool is opened again (the live test of 2026-12-23: closing it lost the paste).
      await open.click();
      await area.waitFor();
      check(await area.inputValue() === FALLS + REFUSED && await object.locator('option').count() === 2, 'closing the dialog lost the paste');
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });

      // A file with a history: the tool takes it and runs by itself.
      if (lang === 'th') {
        await page.locator('.pg-sky-import input[type=file]').setInputFiles({ name: 'aryabhata.tle', mimeType: 'text/plain', buffer: Buffer.from(FALLS) });
        await page.locator('.pg-facts-title', { hasNotText: 'ISS' }).waitFor({ timeout: 30_000 });
        await open.waitFor();
        await open.click();
        await shown();
        check(await find('select.origin').evaluate(s => s.selectedIndex === 0) && await text('.used') === '37 / 37' && await text('.verdict') === verdict,
          'the file\'s history gave another answer: ' + await text('.verdict'));
        await shot(lang + '-file');
      }
      checkErrors();
    } finally { await context.close(); }
  }
}
