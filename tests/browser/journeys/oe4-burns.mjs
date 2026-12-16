export const timeoutMs = 360_000;

export default async function burns(t) {
  for (const [lang, width, title] of [
    ['th', 1366, 'การจุดเครื่องยนต์แบบมีระยะเวลา'],
    ['en', 1080, 'Finite burns'],
    ['ru', 320, 'Импульсы конечной длительности'],
  ]) {
    const { page, context, checkErrors } = await t.open({
      hash: '#/orbit/engineer', lang, viewport: { width, height: width === 320 ? 640 : 850 }, touch: width === 320,
      // The inertial orientation of J2 changes with the date. Match PF-04's epoch.
      fixedTime: new Date('2026-09-26T00:00:00Z'),
      contextOptions: lang === 'en' ? { serviceWorkers: 'block' } : {},
    });
    try {
      const check = (v, why) => t.check(v, lang+' · '+why);
      const open = page.getByRole('button', { name: title, exact: true });
      const planner = page.locator('.pg-maneuvers .pg-preset select').first();
      await open.waitFor({ timeout: 60_000 });
      const before = await planner.inputValue();
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, {timeout: 60_000});
        await context.setOffline(true);
      }
      const requests = [];
      if (lang === 'en') {
        await page.route('**/assets/oe4-panel-*.js*', route => {
          requests.push(route.request().url());
          return requests.length === 1 ? route.abort() : route.continue();
        });
      }
      await open.click();
      const modal = page.getByRole('dialog',{ name: title });
      const q = key => modal.locator('#oe4-'+key);
      const ready = () => q('apply').waitFor({state:'visible', timeout:40_000});
      const result = async row => {
        const s = await q('metrics').locator('tr').nth(row).locator('td').last().textContent();
        return Number(lang==='ru' ? s.replace(/\s/g,'').replace(',','.') : s.replace(/[,\s]/g,''));
      };
      if (lang === 'en') {
        await modal.locator('.dialog-body button').press('Enter');
        await ready();
        check(requests.length===2 && requests[0]!==requests[1], 'retry omitted the fresh address');
      }
      await ready();
      check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth+1), 'horizontal overflow');
      check(await result(0)===1844.94 && await result(3)===35.78, 'three-apogee budget');
      check(await result(4)===35786 && await result(5)===35786, 'wrong achieved circle');
      await q('events').locator('summary').click();
      check(await q('sequence').locator('tr').count()===4, 'expected three engine runs');
      await q('slider').press('Home');
      check(await q('clock').textContent()==='T + 00:00:00', 'time origin');
      if (lang === 'th') {
        await q('example').selectOption('geo1');
        await ready();
        check(await result(4)<32000 && await result(6)>1, 'open-loop replay misreported GEO');
        await q('example').selectOption('best');
        await q('j2').check();
        await ready();
        check(await result(0)===444.33 && await result(3)===514.85 && await result(6)===52.6, 'finite rendezvous');
        await q('apply').click();
        await modal.waitFor({state:'detached'});
        const receipt = await page.locator('.pg-receipt').textContent();
        check(receipt.includes('514.850') && receipt.includes('1,558.850'), 'wrong O03 debit');
        await planner.selectOption('manual');
        await open.click();
        await ready();
        check(await q('example').inputValue()==='current' && await q('j2').isChecked(), 'did not use planner state');
        const left = await modal.locator('[name=propellant]').evaluate(n=>n.valueAsNumber);
        check(Math.abs(left-514.85036)<.0001, 'next plan used rounded or original propellant');
      } else {
        const prop = modal.locator('[name=propellant]');
        await prop.fill('0');
        check(await q('apply').isHidden(), 'stale adoption after edit');
        await q('run').click();
        await page.waitForFunction(() => document.querySelector('#oe4-run').textContent.includes('→'));
        check(await q('notice').isVisible() && await q('apply').isHidden(), 'starved trajectory offered');
        await prop.fill('2475');
        await q('run').evaluate(n => { n.click(); n.click(); });
        check(await q('apply').isHidden() && await q('notice').isVisible(), 'Stop left results');
        await q('run').click();
        await ready();
      }
      await page.keyboard.press('Escape');
      await modal.waitFor({state:'detached'});
      check(await open.evaluate(n => n===document.activeElement), 'focus lost after close');
      if (lang !== 'th') check(await planner.inputValue()===before, 'preview changed the plan');

      if (lang==='en') {
        const play = page.locator('.pg-play').first();
        if (await play.textContent()==='❚❚') await play.click();
        const preset = page.locator('.pg-preset select').filter({ has: page.locator('[value="sso"]') }).first();
        await preset.selectOption('sso');
        // Cancel before the booting worker can finish, regardless of runner speed.
        await planner.evaluate(select => {
          select.value='rendezvous';
          select.dispatchEvent(new Event('change'));
          document.querySelector('.pg-stop-search').click();
        });
        check(await page.locator('.pg-plan').count()===0, 'cancelled grid still has a plan');
        await page.locator('.pg-retry-search').click();
        const table = page.locator('.pg-plan .pg-burns');
        await table.waitFor({state:'attached'});
        check((await page.locator('.pg-plan').innerText()).includes('900 × 900'), 'SSO arrival did not close');
        await page.locator('.pg-plane-toggle input').check();
        const boxes = page.locator('.pg-maneuvers > .pg-fields .pg-field-box');
        check(await boxes.count()===6, 'missing target plane controls');
        await boxes.nth(1).fill('98');
        await boxes.nth(1).press('Tab');
        await page.locator('.pg-porkchop-btn').click();
        await table.waitFor({state:'attached'});
        check((await page.locator('.pg-plan').innerText()).includes('98.00°'), 'used stale plane');
        check(await page.locator('.pg-canvas-porkchop').isVisible(), 'missing grid');
        await open.click();
        await ready();
        check(await q('example').inputValue()==='current' && await result(6)===98, 'wrong finite target plane');
        await page.keyboard.press('Escape');
        await modal.waitFor({state:'detached'});
      }
      checkErrors();
    } finally { await context.close(); }
  }
}
