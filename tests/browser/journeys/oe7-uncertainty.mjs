/** OE-7: one object's uncertainty from typed figures, then from an imported history of its element sets. */
import { readFileSync } from 'node:fs';

export const timeoutMs = 480_000;

const stored = JSON.parse(readFileSync(new URL('../../fixtures/astro/tools/history/orekit-history.json', import.meta.url), 'utf8'));
/** The `station` history: fifteen sets of one object over two weeks, the newest last. */
const station = stored.histories.find(h => h.name === 'station').lines;
const fileOf = lines => Buffer.from(lines.map(([a, b]) => `ISS (HISTORY)\n${a}\n${b}\n`).join(''));
/** The newest set, the two before it and the four oldest: every set gives six earlier ones, a week gives two. */
const thinned = [...station.slice(0, 4), ...station.slice(-3)];

/** SZ-21 MODULE at 224 x 242 km, CelesTrak's set of 2026-12-23. */
const LOW = [{
  OBJECT_NAME: 'SZ-21 MODULE', OBJECT_ID: '2025-246C', EPOCH: '2026-12-23T05:37:35.084640', MEAN_MOTION: 16.15790715, ECCENTRICITY: 0.0013486,
  INCLINATION: 41.4599, RA_OF_ASC_NODE: 188.1669, ARG_OF_PERICENTER: 310.6434, MEAN_ANOMALY: 49.3251, EPHEMERIS_TYPE: 0,
  CLASSIFICATION_TYPE: 'U', NORAD_CAT_ID: 66515, ELEMENT_SET_NO: 999, REV_AT_EPOCH: 6381, BSTAR: 0.00024256, MEAN_MOTION_DOT: 0.00362259,
  MEAN_MOTION_DDOT: 7.7689e-05,
}];

const metres = s => parseFloat(s) * (s.endsWith(' km') ? 1000 : 1);

export default async function uncertainty(t) {
  for (const [lang, width, title, words] of [
    ['th', 1366, 'ความไม่แน่นอนของตำแหน่ง', {
      soon: ['ใน "หาวงโคจรจากข้อมูลสังเกต" ก่อน', 'ของหน้า Sky ก่อน'], changed: 'เปลี่ยนค่าแล้ว กดคำนวณเพื่อดูผลใหม่', stopped: 'หยุดแล้ว เลือกคำนวณเพื่อเริ่มใหม่',
      bad: 'ใส่ตัวเลขที่มากกว่าศูนย์ให้ครบทุกช่อง',
    }],
    ['en', 1024, 'Position uncertainty', {
      soon: ['in "Orbit from observations" first', 'in Sky first'], changed: 'Settings changed. Run again to see the new results.', stopped: 'Stopped. Run again to restart.',
      bad: 'Enter a number above zero in every field.', few: 'Only 2 sets could be used. At least 3 usable earlier sets are needed.',
    }],
    ['ru', 320, 'Неопределённость положения', {
      soon: ['в «Орбита по наблюдениям»', 'сближении (CDM)» в Sky'], changed: 'Параметры изменены. Запустите расчёт ещё раз.', stopped: 'Расчёт остановлен. Можно запустить заново.',
      bad: 'Введите число больше нуля в каждое поле.',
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
        await page.route('**/assets/oe7-panel-*.js*', route => {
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
      const result = find('article'), chart = find('.chart svg'), range = find('[type=range]'), go = find('.go'), status = find('.status');
      const text = q => find(q).textContent();
      const fits = async () => check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), 'horizontal overflow');
      const cards = async () => (await find('.cards b').allTextContents()).map(metres);
      const run = async () => { await go.click(); await chart.waitFor({ timeout: 120_000 }); };
      if (lang === 'en') {
        const retry = find('.dialog-body button');
        await retry.waitFor();
        await retry.press('Enter');
        await chart.waitFor({ timeout: 120_000 });
        check(requests.length === 2 && requests[0] !== requests[1], 'retry used a failed address');
      }

      // Typed figures: the first run starts by itself from the app's estimate for a fresh set of this class of orbit.
      await chart.waitFor({ timeout: 120_000 });
      check(await find('select.origin').evaluate(s => s.selectedIndex === 0 && s.options[1].disabled), 'one set was offered as a history');
      check(await find('select.origin').evaluate((s, soon) => [2, 3].every(i => s.options[i].disabled && s.options[i].text.endsWith(soon[3 - i])), words.soon),
        'the two sources that cannot be chosen are not named so');
      const typed = await find('.grid input').evaluateAll(inputs => inputs.map(input => input.valueAsNumber));
      check(typed.length === 4 && typed.every(x => x > 0), 'missing default figures ' + typed);
      check(await find('.cards b').count() === 3 && (await cards()).every(m => m > 0), 'expected three cards');
      check(await chart.locator('path[stroke-dasharray="5 5"]').count() === 1 && await chart.locator('path[stroke-width="2.2"]').count() === 3,
        'expected three curves and the dashed straight-line radial one');
      check(await find('tbody tr').count() === 3 && (await find('tbody td').allTextContents()).every(s => metres(s) > 0), 'expected a table of three rows');
      check((await text('.provenance')).includes('DOP853') && await find('.history').isHidden(), 'missing provenance, or a history block for typed figures');
      await fits();
      await shot(lang + '-typed');
      check(await range.getAttribute('max') === '144' && await range.inputValue() === '144' && await text('.elapsed') === '+24:00:00', 'expected a day at 600 s');
      const end = await text('time'), last = await cards();
      await range.press('Home');
      const first = await text('time');
      check(Date.parse(end) - Date.parse(first) === 86_400_000 && await text('.elapsed') === '+00:00:00', 'wrong span ' + first + ' to ' + end);
      check((await text('.info')).endsWith(first), 'the first sample is not the start');
      const start = await cards();
      check(start.every((m, i) => Math.abs(m / typed[i] - 1) < 2e-3), 'the start is not the typed figures: ' + start + ' against ' + typed);
      // how fast it grows is the object's own and changes with the day's data: a day of the growth typed, at the least
      check(last[1] > start[1] && last[1] > 0.9 * Math.hypot(typed[1], typed[3]), 'the slider did not move the figures: ' + start + ' to ' + last + ' with ' + typed);
      await range.press('ArrowRight');
      check(Date.parse(await text('time')) - Date.parse(first) === 600_000 && await text('.elapsed') === '+00:10:00', 'sample step');

      // A changed figure clears the result and says so; 0 is refused in words.
      await find('input.sigma1').fill('400');
      // While typing already: cleared on leaving the field, the layout moved Run from under the press that left it.
      check(await result.isHidden(), 'typing left the old result');
      await find('input.sigma1').press('Tab');
      check(await result.isHidden() && await status.textContent() === words.changed, 'a changed figure left the old result');
      await find('input.growth').fill('0');
      await go.click();
      check(await result.isHidden() && await status.textContent() === words.bad && jobs.length === 1 && await ended(), 'accepted a growth of 0');
      await find('input.growth').fill('1500');

      // Stop ends a run that is in flight, and so does closing the dialog.
      await find('select.span').selectOption({ index: 2 });
      const before = jobs.length;
      await go.click();
      await page.waitForFunction(() => document.querySelector('.oe7 progress').value > 0, null, { timeout: 60_000 });
      check(await go.evaluate(b => b.classList.contains('stop')) && await find('fieldset').first().evaluate(f => f.disabled), 'a run in flight did not offer Stop');
      await go.click();
      check(await status.textContent() === words.stopped && await result.isHidden() && await find('progress').isHidden()
        && await go.evaluate(b => !b.classList.contains('stop')), 'Stop left the run on screen');
      check(jobs.length === before + 1 && await ended(), 'Stop did not end the worker');
      await go.click();
      await page.waitForFunction(() => document.querySelector('.oe7 progress').value > 0, null, { timeout: 60_000 });
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      check(await open.evaluate(b => b === document.activeElement), 'focus lost on close');
      check(jobs.length === before + 2 && await ended(), 'closing the dialog left a worker running');

      // A file with a history of one object makes the history the source the tool starts from.
      const lines = lang === 'en' ? thinned : station;
      await page.locator('.pg-sky-import input[type=file]').setInputFiles({ name: 'station-history.tle', mimeType: 'text/plain', buffer: fileOf(lines) });
      await page.waitForFunction(() => document.querySelector('.pg-sky .pg-preset select')?.value === 'imported');
      await open.click();
      await chart.waitFor({ timeout: 120_000 });
      check((await text('.oe-source')).includes('ISS (HISTORY) · #25544'), 'the tool did not open on the imported object');
      check(await find('select.origin').evaluate((s, n) => s.selectedIndex === 1 && !s.options[1].disabled && s.options[1].text.includes(' · ' + n + ' '), lines.length),
        'the history is not the chosen source');
      check(await find('.from-typed').isHidden() && await find('select.window').isVisible(), 'typed figures shown beside a history');
      check((await text('.info')).endsWith('2026-09-26 09:35:46.494 UTC'), 'the arc does not start at the newest set');
      check(await find('.history').isVisible() && (await text('.used')).startsWith(lines.length - 1 + ' ') && await text('.left') === '0',
        'missing the block of what the history gave: ' + await text('.used'));
      check((await text('.spread0')).split(' · ').length === 3 && (await text('.offset')).split(' · ').length === 3, 'missing the history\'s spread or its mean');
      check(await find('tbody tr').count() === 3 && await find('.cards b').count() === 3 && (await cards()).every(m => m > 0), 'missing result from a history');
      await fits();
      await shot(lang + '-history');
      // A week of the full history holds eight earlier sets; of the thinned one two, which is too few.
      await find('select.window').selectOption({ index: 0 });
      check(await result.isHidden() && await status.textContent() === words.changed, 'a changed window left the old result');
      await go.click();
      if (lang === 'en') {
        await status.filter({ hasText: words.few }).waitFor({ timeout: 60_000 });
        check(await result.isHidden() && await status.textContent() === words.few && !await chart.count(), 'two earlier sets were not refused');
        await find('select.window').selectOption({ index: 1 });
        await run();
        check((await text('.used')).startsWith('6 '), 'two weeks did not bring the six sets back');
      } else {
        await chart.waitFor({ timeout: 120_000 });
        check((await text('.used')).startsWith('8 ') && (await text('.left')).startsWith('6 '), 'a week of the history: ' + await text('.used') + ', ' + await text('.left'));
      }
      await fits();
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      check(await open.evaluate(b => b === document.activeElement), 'focus lost on the second close');
      check(await ended(), 'a worker outlived its dialog');
      checkErrors();
    } finally { await context.close(); }
  }
  await comesDown(t);
}

/**
 * An object about to come down (the live test of 2026-12-23: after 15 s it gave "try a shorter duration", and with more
 * drag it ran for minutes). It is told when it falls and the span that can be had, on the day of its set.
 */
async function comesDown(t) {
  const { page, context, checkErrors, shot } = await t.open({ hash: '#/orbit/engineer', lang: 'th', viewport: { width: 1366, height: 850 }, fixedTime: new Date('2026-12-23T22:00:00Z') });
  try {
    const check = (v, message) => t.check(v, 'an object that comes down · ' + message);
    await page.locator('.pg-mode').last().click();
    const open = page.getByRole('button', { name: 'ความไม่แน่นอนของตำแหน่ง', exact: true });
    await open.waitFor({ timeout: 60_000 });
    await page.locator('.pg-sky-import input[type=file]').setInputFiles({ name: 'module.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(LOW)) });
    await page.locator('.pg-facts-title', { hasText: 'SZ-21' }).waitFor({ timeout: 30_000 });
    await open.click();
    const modal = page.getByRole('dialog', { name: 'ความไม่แน่นอนของตำแหน่ง' });
    const status = modal.locator('.status'), chart = modal.locator('.chart svg'), ratio = modal.locator('select.ratio');
    await chart.waitFor({ timeout: 120_000 });
    check(await ratio.inputValue() === '0.005', 'the drag at first is not the nearest to its own: ' + await ratio.inputValue());
    await modal.locator('select.span').selectOption({ index: 3 });
    await modal.locator('.go').click();
    await status.filter({ hasText: 'ตกกลับสู่โลก' }).waitFor({ timeout: 60_000 });
    const falls = await status.textContent();
    check(falls.includes('A/m = 0.005 ') && / 1[45]\d /.test(falls) && falls.includes('72 h') && await modal.locator('article').isHidden(), 'the fall was not told: ' + falls);
    await shot('down');
    checkErrors();
  } finally { await context.close(); }
}
