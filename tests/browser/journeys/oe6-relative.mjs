export const timeoutMs = 360_000;

export default async function relative(t) {
  for (const [lang, width, title] of [
    ['th', 1366, 'การเคลื่อนที่สัมพัทธ์'],
    ['en', 1024, 'Relative motion'],
    ['ru', 320, 'Относительное движение'],
  ]) {
    const { page, context, checkErrors } = await t.open({
      hash: '#/orbit/engineer', lang, viewport: { width, height: width === 320 ? 640 : 850 }, touch: width === 320,
      contextOptions: lang === 'en' ? { serviceWorkers: 'block' } : {},
    });
    try {
      const open = page.getByRole('button', { name: title, exact: true });
      await open.waitFor({ timeout: 60_000 });
      const planner = page.locator('.pg-maneuvers .pg-preset select').first();
      const before = await planner.inputValue();
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
        await context.setOffline(true);
      }
      const requests = [];
      if (lang === 'en') {
        await page.route('**/assets/oe6-panel-*.js*', route => {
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
      const chart = find('.track svg'), range = find('[type=range]'), models = find('.models button');
      const check = (v, message) => t.check(v, lang + ' · ' + message);
      const fits = async () => check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), 'horizontal overflow');
      const pressed = async b => await b.getAttribute('aria-pressed') === 'true';
      const text = q => find(q).textContent();
      const change = async preset => {
        await find('[name=preset]').selectOption(preset);
        await chart.waitFor({ timeout: 40_000 });
      };
      const path = () => chart.locator('polyline').first().getAttribute('points');
      const edit = async () => { if (!await find('form').isVisible()) await find('.edit').click(); };
      if (lang === 'en') {
        const retry = find('.dialog-body button');
        await retry.waitFor();
        await retry.press('Enter');
        await chart.waitFor();
        check(requests.length === 2 && requests[0] !== requests[1], 'retry used a failed address');
        check(await find('.dialog-close').evaluate(b => b === document.activeElement), 'retry lost keyboard focus');
      }
      await chart.waitFor({ timeout: 40_000 });
      await fits();
      check(await find('.plots polyline').count() === 8, 'expected a projection and three histories with two paths each');
      check(await range.inputValue() === '180' && await text('time') === '00:23:08', 'wrong quarter orbit');
      check((await text('.range')).replace(',','.') === '205.617 m', 'wrong initial example');
      check(await text('.live') && !await find('.models').isVisible(), 'missing result or spurious model choice');
      const original = await path(), difference = await text('.difference');
      await find('.planes button').last().click();
      check(await path() !== original && await text('.difference') === difference, 'projection changed 3-D error or left the old path');
      await range.press('Home');
      check(await text('time') === '00:00:00' && await text('.difference') === '< 1 mm', 'wrong zero epoch or reporting floor');
      await find('.readout summary').click();
      // The browser queues the details toggle. The panel fills all rows
      // in that handler, while locator.count() returns immediately.
      await find('.readout tbody tr').nth(5).waitFor({ state: 'visible' });
      check(await find('tbody tr').count() === 6 && await find('tbody tr').nth(2).locator('td').first().textContent() === '55',
        'missing cross-track position or rates');
      await fits();
      await find('.readout summary').click();

      await change('ellipse');
      check(await pressed(models.first()) && await text('.difference') === '< 1 mm', 'ellipse did not start with YA');
      const separation = await text('.range');
      await models.last().click();
      check(await pressed(models.last()) && await find('.caution').isVisible(), 'missing warning about circular motion');
      check((await text('.difference')).replace(',','.') === '15.478 m' && await text('.range') === separation,
        'incorrect CW comparison or different physical reference');
      await fits();
      await find('.peak').click();
      check(await text('.difference') === await text('.peak strong'), 'maximum did not select its own sample');
      await models.first().click();
      check(!await find('.caution').isVisible(), 'stale warning for YA');
      await range.press('End');
      check(await text('time') === '01:48:24', 'wrong elliptical period');
      await find('.play').click();
      await page.waitForFunction(() => {
        const i = document.querySelector('.oe6 [type=range]').valueAsNumber;
        return i > 0 && i < 720;
      });
      await range.press('Home');
      check(await range.inputValue() === '0', 'manual input did not pause playback');
      await change('tilted');
      check(await range.getAttribute('max') === '1440', 'wrong span');
      // A projected maximum in S–W would select 1266 or 1242 instead.
      await find('.planes button').nth(1).click();
      await find('.peak').click();
      check(await range.inputValue() === '1246', 'wrong 3D maximum for YA');
      await models.last().click();
      await find('.peak').click();
      check(await range.inputValue() === '1241', 'wrong 3D maximum for CW');
      await find('.marks button').last().click();
      check(await range.inputValue() === '1440', 'last mark');
      await edit();
      await find('[name=turns]').fill('0.2');
      check(!await chart.count() && !await text('.live'), 'editing did not clear the result and live text');
      await find('.submit').click();
      check(!await chart.count() && await find('[name=turns]').evaluate(n => !n.validity.valid), 'accepted invalid turn count');

      // Submit and cancel synchronously, before any worker reply can arrive.
      await find('[name=turns]').fill('1');
      await modal.evaluate(d => {
        d.querySelector('.submit').click();
        d.querySelector('.notice button').click();
      });
      check(await find('.submit').evaluate(b => b === document.activeElement) && !await chart.count(), 'lost focus on cancellation');
      await find('.submit').click();
      await chart.waitFor();
      check(await range.getAttribute('max') === '720', 'stale result after cancellation');
      if (lang === 'ru') {
        const custom = async values => {
          await edit();
          await find('form').evaluate((form,fields) => {
            for (const [k,v] of Object.entries(fields)) form.elements.namedItem(k).valueAsNumber = v;
            form.dispatchEvent(new Event('input'));
            form.requestSubmit();
          }, values);
          await chart.waitFor();
        };
        // The largest fixture puts R and S in a different range from W.
        // Tapping the midpoint label must select the same sample on every plot.
        await custom({ perigee: 35786, e: .7, anomaly: 0, turns: 5, R: 10000, S: -10000, W: 10000,
          vR: -10, vS: 10, vW: -10 });
        const times = await modal.evaluate(d => {
          const middle = d.querySelector('.timeaxis span:nth-child(2)').getBoundingClientRect();
          return Array.from(d.querySelectorAll('.history'), g => {
            g.dispatchEvent(new PointerEvent('pointerdown', { clientX: middle.left + middle.width/2 }));
            return d.querySelector('[type=range]').valueAsNumber;
          });
        });
        check(times.length === 3 && times.every(i => i === 1800), 'misaligned 2.5 T ticks ' + times);
        // On this small display S reverses before travelling 16 pixels.
        // The initial direction must still follow +S and -W.
        await custom({ perigee: 730, e: .02, anomaly: 71, turns: 1, R: 0, S: 0, W: 0,
          vR: -.01, vS: .01234, vW: -.005 });
        await find('.planes button').nth(1).click();
        const arrow = await find('.heading').evaluate(p => {
          const { a, b } = p.transform.baseVal.consolidate().matrix;
          return { angle: Math.atan2(b,a), length: 16*Math.hypot(a,b) };
        });
        check(Math.abs(arrow.angle - Math.atan2(.005,.01234)) < 1e-5 && arrow.length <= 11,
          'arrow followed a chord across the reversal');
        await fits();
      }
      await find('.reset').click();
      await chart.waitFor();
      check(await path() === original, 'reset failed');
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      check(await open.evaluate(b => b === document.activeElement), 'focus lost on close');
      check(await planner.inputValue() === before, 'planner choice changed');
      checkErrors();
    } finally { await context.close(); }
  }
}
