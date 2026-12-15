export const timeoutMs = 240_000;

export default async function lambert(t) {
  for (const [lang, width, title] of [
    ['th', 1366, 'วิถีถ่ายโอนแบบแลมเบิร์ต'],
    ['en', 1024, 'Lambert transfers'],
    ['ru', 320, 'Перелёты по Ламберту'],
  ]) {
    const app = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height: 900 }, touch: width === 320 });
    const { page, context } = app;
    try {
      const open = page.getByRole('button', { name: title, exact: true });
      await open.waitFor({ timeout: 60_000 });
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
        await context.setOffline(true);
      }
      await open.click();
      const modal = page.getByRole('dialog', { name: title });
      const find = q => modal.locator(q);
      const svg = find('.plot svg'), example = find('[name=preset]'), models = find('.models button');
      const cards = find('.cards button'), slider = find('input[type=range]');
      const edit = async () => { if (!await find('.adjust').isVisible()) await find('.edit').click(); };
      const fits = async () => t.check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), lang + ' overflow');
      const chart = () => svg.waitFor({ timeout: 40_000 });
      const path = () => svg.locator('polyline').getAttribute('points');
      const blocked = async () => {
        await find('.notice.warn').waitFor();
        t.check(!await svg.count() && !await find('.verified').count(), 'invalid result was presented as verified');
        t.check(!await find('.live').textContent(), 'stale success announced alongside a warning');
      };
      const focused = async q => t.check(await find(q).evaluate(b => {
        const r = b.getBoundingClientRect(), d = b.closest('dialog').getBoundingClientRect();
        return document.activeElement === b && r.height > 0 && r.top >= Math.max(0,d.top) && r.bottom <= Math.min(innerHeight,d.bottom);
      }), 'missing or offscreen keyboard focus on ' + q);
      const pressed = async b => (await b.getAttribute('aria-pressed')) === 'true';
      await chart();
      await fits();
      t.check(await cards.count() === 2 && await pressed(models.nth(1)), 'expected two corrected solutions');
      t.check(await find('.legend button').count() === 2, 'missing branch comparison');
      await app.shot(lang);
      t.check((await find('.live').textContent()).includes(await find('.verified').textContent()), 'missing accessible result');
      await cards.last().focus();
      await page.keyboard.press('Tab');
      await focused('.sensitivity summary');
      await page.keyboard.press('Tab');
      await focused('.technical summary');
      await page.keyboard.press('Shift+Tab');
      await focused('.sensitivity summary');
      await page.keyboard.press('Enter');
      t.check(await find('.sensitivity .metric').count() === 2, 'sensitivity comparison missing');
      await find('.sensitivity summary').click();
      const first = await path();
      await cards.last().click();
      t.check(first !== await path(), 'branch switch left the same arc');
      await slider.press('End');
      for (const mark of await find('.marks button').all()) {
        t.check((await mark.getAttribute('aria-label')).includes(await mark.textContent()), 'time mark lacks visible label');
      }
      t.check(await find('.elapsed').textContent() === '03:35:00', 'wrong elapsed time at B');
      t.check((await find('.altitude').textContent()).replace(/\D/g,'') === '4500', 'wrong arrival altitude');
      await find('.marks button').first().click();
      t.check(await find('.elapsed').textContent() === '00:00:00', 'did not return to A');
      await find('.play').click();
      await page.waitForFunction(() => document.querySelector('.oe5 input[type=range]').valueAsNumber > 0);
      await slider.press('Home');
      await models.last().click();
      await chart();
      t.check(await find('.phases').isVisible() && await pressed(cards.last()), 'finite burns missing');
      t.check(!await find('.legend button[aria-pressed]').count(), 'unverified overlay');
      await find('.legend .engine').last().click();
      t.check(await find('[data-dot].firing').count() === 1, 'missing burn marker');
      await cards.first().click();
      await blocked();
      await find('.notice button').click();
      await chart();
      t.check(await pressed(models.first()), 'explicit two-body switch failed');
      await example.selectOption('many');
      await chart();
      t.check(await pressed(cards.last()), 'selected an Earth crossing');
      await cards.first().click();
      await blocked();
      await example.selectOption('reverse');
      await chart();
      if (lang === 'en') t.check(await find('.direction').textContent() === 'Retrograde', 'wrong direction');
      await example.selectOption('straight');
      await blocked();
      t.check(!await cards.count(), 'exactly opposite rays have no unique plane');
      await find('.notice button').click();
      await chart();
      t.check(await find('[name=plane]').isChecked(), 'explicit orientation missing');
      await example.selectOption('near');
      await chart();
      await example.selectOption('early');
      await blocked();
      t.check(await find('.timing .metric').count() === 2, 'missing minimum time');
      await find('.notice button').click();
      await cards.first().waitFor();
      await find('.reset').click();
      await chart();
      if (width === 320) await page.setViewportSize({ width, height: 550 });
      await edit();
      await find('.adjust').click();
      await fits();
      await find('[name=propellant]').fill('1000');
      await find('.apply').click();
      t.check(!await find('[name=propellant]').evaluate(x => x.checkValidity()), 'unphysical mass accepted');
      await page.keyboard.press('Escape');
      await chart();
      await focused('.adjust');
      await find('.adjust').click();
      await find('[name=propellant]').fill('0');
      await find('.apply').click();
      await blocked();
      await focused(width === 320 ? '.edit' : '.adjust');
      await fits();
      await edit();
      // Start and cancel in a single event loop turn, before even a fast worker can reply.
      await modal.evaluate(d => {
        d.querySelector('.submit').click();
        const cancel = d.querySelector('.notice button');
        cancel.focus();
        cancel.click();
      });
      await focused('.submit');
      await find('input[name=turns]').fill('1.5');
      t.check(!await cards.count() && !await svg.count(), 'editing did not clear the result');
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      t.check(await open.evaluate(b => b === document.activeElement), 'focus lost on close');
      app.checkErrors();
    } finally { await context.close(); }
  }
}
