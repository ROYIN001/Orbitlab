import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export const timeoutMs = 300_000;

async function download(page, button) {
  const wait = page.waitForEvent('download');
  await button.click();
  const file = await wait;
  return { name: file.suggestedFilename(), buffer: await readFile(await file.path()), mimeType: 'text/plain' };
}

/** Real OE-1 history → KVN → imported segment → CSV. Offline includes
 * the first import of the parser and the file panel, even on a narrow phone. */
export default async function files(t) {
  for (const [lang, width, title] of [
    ['th', 1280, 'ไฟล์วงโคจร'], ['en', 1024, 'Orbit files'], ['ru', 320, 'Файлы орбит'],
  ]) {
    const app = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height: 900 }, touch: width === 320 });
    const { page, context } = app;
    try {
      await page.locator('.pg-mode').last().click();
      const trigger = page.getByRole('button', { name: title, exact: true });
      await trigger.waitFor({ timeout: 60_000 });
      if (lang === 'ru') {
        await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 60_000 });
        await context.setOffline(true);
      }
      await page.locator('.pg-numerical').click();
      await page.locator('dialog.oe1 .pg-files').click();
      const modal = page.getByRole('dialog', { name: title });
      const field = key => modal.locator('[data-el="' + key + '"]');
      const save = field('save'), preview = field('preview');
      await save.waitFor({ timeout: 30_000 });
      t.check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), lang + ' overflow');
      t.check((await field('meta').textContent()).includes('361'), 'expected all six hours');
      t.check((await preview.textContent()).includes('CCSDS_OEM_VERS = 3.0'), 'missing KVN');
      await app.shot(lang);
      const oem = await download(page, save);
      const states = oem.buffer.toString().split(/\r?\n/).filter(l => /^\d{4}-/.test(l));
      t.check(states.length === 361, 'downloaded a truncated OEM');
      await field('formats').getByText('OPM').click();
      await field('index').press('Home');
      const opm = await download(page, save);
      t.check(opm.buffer.toString().includes('EPOCH = ' + states[0].split(' ')[0]), 'wrong OPM epoch');
      await field('read').click();
      await field('file').setInputFiles(oem);
      const csv = await download(page, save);
      const rows = csv.buffer.toString().trim().split(/\r?\n/);
      const sha = createHash('sha256').update(oem.buffer).digest('hex');
      t.check(rows.length === 362 && rows[1].startsWith(sha + ','), 'missing rows or original file digest');
      for (const [i, state] of states.entries()) {
        t.check(rows[i + 1].endsWith(',' + state.split(' ').join(',')), 'changed state at row ' + i);
      }
      await field('file').setInputFiles({ ...oem, buffer: Buffer.from('CCSDS_OEM_VERS = 3.0\nBAD = 0') });
      await modal.locator('[data-el=status].bad').waitFor();
      t.check(await save.isHidden() && !(await preview.textContent()), 'stale download after rejected input');
      await field('file').setInputFiles(opm);
      await save.waitFor();
      t.check(await preview.locator('tr').count() === 2, 'expected one state');
      await field('clear').click();
      t.check(await save.isHidden() && !(await field('source').textContent()), 'clear retained imported data');
      await field('send').click();
      await field('kind').selectOption('passes');
      const passes = (await download(page, save)).buffer.toString();
      t.check(passes.includes('min_elevation_deg') && passes.includes('bangkok'), 'missing station inputs');
      await page.keyboard.press('Escape');
      await modal.waitFor({ state: 'detached' });
      t.check(await trigger.evaluate(b => b === document.activeElement), 'did not restore focus');
      if (lang === 'en') {
        const [iss] = JSON.parse(await readFile(new URL('../../fixtures/gp/iss.json', import.meta.url), 'utf8'));
        const buffer = Buffer.from(JSON.stringify([iss, { ...iss, NORAD_CAT_ID: 88888, OBJECT_NAME: 'COMPANION',
          RA_OF_ASC_NODE: iss.RA_OF_ASC_NODE + 0.01 },
        // some 12 km along the same orbit: flying with it, and beyond the page's own 5 km
        { ...iss, NORAD_CAT_ID: 88889, OBJECT_NAME: 'FARTHER', MEAN_ANOMALY: (iss.MEAN_ANOMALY + 0.1) % 360 } ]));
        await page.locator('.pg-sky-import input').setInputFiles({ name: 'local.json', mimeType: 'application/json', buffer });
        await page.waitForFunction(() => document.querySelector('.pg-sky .pg-preset select')?.value === 'imported');
        await trigger.click();
        await field('include').waitFor();
        t.check(await save.isHidden() && !await field('include').isChecked(), 'private export without selection');
        await field('include').check();
        const file = (await download(page, save)).buffer.toString();
        t.check(file.includes(createHash('sha256').update(buffer).digest('hex')) && !file.includes('local.json'), 'private provenance');
        await page.keyboard.press('Escape');
        await modal.waitFor({ state: 'detached' });
        await page.locator('.pg-over > summary').click();
        await page.locator('.pg-over .pg-tool-row select').first().selectOption('15');
        await page.locator('.pg-over .pg-tool-row select').last().selectOption('3');
        await page.locator('.pg-over > button.watch-btn').click();
        await page.locator('.pg-over-list li').first().waitFor();
        await page.locator('.pg-conj > summary').click();
        await page.locator('.pg-conj > button.watch-btn').click();
        // the companion shares the station's orbit: named as flying with it, not listed as an approach
        const along = page.locator('.pg-conj .pg-result .pg-conj-along');
        await along.waitFor({ timeout: 60_000 });
        // the one object that comes near is beside it: the status does not say that nothing does
        const status = await page.locator('.pg-conj .pg-conj-status').textContent();
        t.check(!/^Nothing comes nearer/.test(status), 'the status says that nothing comes near: ' + status);
        t.check((await along.textContent()).includes('COMPANION'), 'the companion is not named as flying along');
        t.check(/COMPANION \([\d.]+ km\)/.test(await along.textContent()) && /FARTHER(?! \()/.test(await along.textContent()), 'a distance only within the limit: ' + await along.textContent());
        t.check(!(await page.locator('.pg-conj .pg-conj-list').allTextContents()).join().includes('COMPANION'), 'the companion is listed as an approach');
        await trigger.click();
        for (const [option, column] of [['over', 'off_nadir_deg'], ['near', 'miss_distance_m']]) {
          await field('kind').selectOption(option);
          t.check(await save.isHidden() && !await field('include').isChecked(), 'consent persisted');
          await field('include').check();
          const events = (await download(page, save)).buffer.toString();
          t.check(events.includes(column) && events.includes('COMPANION'), 'missing ' + option);
          if (option === 'near') t.check(/,flies_along\r?\n/.test(events) && /COMPANION.*,true\r?\n/.test(events), 'near: the companion is not marked as flying along');
          if (option === 'near') t.check(!events.includes('FARTHER'), 'near: the file lists an object beyond its limit');
        }
      }
      app.checkErrors();
    } finally { await context.close(); }
  }
}
