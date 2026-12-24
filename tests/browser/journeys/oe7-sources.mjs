/** OE-7 started from the orbit and the drag that OE-8 found, then from a conjunction message open in Sky (plan S20-3B-followup, row P1). */
import { readFileSync } from 'node:fs';

export const timeoutMs = 420_000;

/**
 * The station's set from a file, on the day of its epoch. The catalogue's own is refreshed before the site is published,
 * and on some days a day of the station's motion does not tell its drag (0.0031 ± 0.0024 on 2026-12-24).
 */
const station = readFileSync(new URL('../../fixtures/gp/iss.tle', import.meta.url));
const [year, day] = [0, 0].map((_, i) => Number(station.toString().split(/\r?\n/)[1].slice(...[[18, 20], [20, 32]][i])));
const READING = new Date(Date.UTC(2000 + year, 0, 1) + (day - 1 + 0.1) * 86400e3);

/** A message about the station and another object: states 100 m apart, the whole covariance of each. */
const NAMES = ['R', 'T', 'N', 'RDOT', 'TDOT', 'NDOT'].flatMap((row, i, all) => all.slice(0, i + 1).map(column => `C${row}_${column}`));
const SIZES = [30, 400, 20, 0.4, 0.03, 0.02];
const message = (rates = true) => ['CCSDS_CDM_VERS = 1.0', 'CREATION_DATE = 2026-12-20T00:00:00.000', 'ORIGINATOR = ' + (rates ? 'WHOLE' : 'SHORT'), 'TCA = 2026-12-21T07:00:00.000', 'COMMENT HBR = 10',
  ...[['OBJECT1', '25544', 6778, 4.7], ['OBJECT2', '99999', 6778.1, -4.7]].flatMap(([role, id, x, vy]) => [
    `OBJECT = ${role}`, `OBJECT_DESIGNATOR = ${id}`, `OBJECT_NAME = ${role}`, 'REF_FRAME = EME2000',
    `X = ${x} [km]`, 'Y = 0 [km]', 'Z = 0 [km]', 'X_DOT = 0 [km/s]', `Y_DOT = ${vy} [km/s]`, 'Z_DOT = 6.06 [km/s]',
    ...NAMES.filter(name => rates || !name.includes('DOT')).map(name => {
      const [row, column] = name.slice(1).split('_').map(a => ['R', 'T', 'N', 'RDOT', 'TDOT', 'NDOT'].indexOf(a));
      return `${name} = ${row === column ? SIZES[row] ** 2 : 0} [m**2]`;
    }),
  ])].join('\n');

export default async function sources(t) {
  for (const [lang, width, find8, find7, words] of [
    ['th', 1366, 'หาวงโคจรจากข้อมูลสังเกต', 'ความไม่แน่นอนของตำแหน่ง', { rates: 'ไม่มีความไม่แน่นอนของความเร็ว' }],
    ['en', 1024, 'Orbit from observations', 'Position uncertainty', { rates: 'no velocity uncertainty' }],
    ['ru', 320, 'Орбита по наблюдениям', 'Неопределённость положения', { rates: 'нет неопределённости скорости' }],
  ]) {
    const { page, context, checkErrors, shot } = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height: width === 320 ? 640 : 850 }, touch: width === 320, fixedTime: READING });
    try {
      const check = (v, m) => t.check(v, lang + ' · ' + m);
      await page.locator('.pg-mode').last().click();
      await page.locator('.pg-sky-import input[type=file]').setInputFiles({ name: 'station.tle', mimeType: 'text/plain', buffer: station });
      // the packaged catalogue's station is on the page already, under the same name
      await page.waitForFunction(() => document.querySelector('.pg-sky .pg-preset select')?.value === 'imported', null, { timeout: 30_000 });
      const open = async title => {
        const button = page.getByRole('button', { name: title, exact: true });
        await button.waitFor({ timeout: 60_000 });
        await button.click();
        const modal = page.getByRole('dialog', { name: title });
        await modal.locator('article:not([hidden]) .chart svg').waitFor({ timeout: 120_000 });
        return modal;
      };
      const close = async modal => { await page.keyboard.press('Escape'); await modal.waitFor({ state: 'detached' }); };
      const run = async modal => { await modal.locator('.go').click(); await modal.locator('article:not([hidden]) .chart svg').waitFor({ timeout: 120_000 }); };
      const fits = async (modal, where) => check(await modal.evaluate(d => d.scrollWidth <= d.clientWidth + 1), where + ': horizontal overflow');

      // Before any answer or message neither can be chosen.
      let modal = await open(find7);
      check(await modal.locator('select.origin').evaluate(s => s.options[2].disabled && s.options[3].disabled), 'a source was offered with nothing behind it');
      await close(modal);

      // OE-8 with the drag fitted: a day of positions of the element set.
      modal = await open(find8);
      const fitDrag = modal.locator('input.fit-drag');
      check(!await fitDrag.isChecked() && await modal.locator('.drag-found').isHidden() && await modal.locator('.handed').isVisible(), 'the drag was fitted unasked, or the answer not handed on');
      await modal.locator('input.drag').uncheck();
      check(await fitDrag.isDisabled(), 'the drag can be fitted on a flight without it');
      await modal.locator('input.drag').check();
      await fitDrag.check();
      await modal.locator('select.span').selectOption({ index: 1 });
      await modal.locator('select.every').selectOption({ index: 2 });
      await run(modal);
      const [, b, sigma] = (await modal.locator('.drag-found').textContent()).match(/^([\d.e-]+) ± ([\d.e-]+) m²\/kg$/) ?? [];
      check(Number(b) > 2 * Number(sigma) && Number(sigma) > 0, 'the drag found is not told: ' + b + ' ± ' + sigma);
      check(await modal.locator('.untold').isHidden() && await modal.locator('.handed').isVisible(), 'a drag that is told was called untold, or not handed on');
      await fits(modal, 'OE-8');
      await modal.locator('.of-drag').first().scrollIntoViewIfNeeded();
      await shot(lang + '-drag');
      const first = await modal.locator('.cards b').allTextContents();
      const epoch = (await modal.locator('.info').textContent()).match(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/)[0];
      await close(modal);

      // Opened again, its own first run does not take that answer's place; OE-7 starts from it.
      modal = await open(find8);
      await close(modal);
      modal = await open(find7);
      const origin = modal.locator('select.origin');
      check(await origin.evaluate(s => s.selectedIndex === 0 && s.options[2].disabled && !s.options[3].disabled), 'the fit is not offered, or was chosen unasked');
      await origin.selectOption({ index: 3 });
      const note = modal.locator('.from-start');
      check(await modal.locator('.from-typed').isHidden() && (await note.textContent()).includes(epoch) && (await note.textContent()).includes(b), 'the start is not named: ' + await note.textContent());
      await run(modal);
      const point = modal.locator('article input[type=range]');
      await point.fill('0');
      check((await modal.locator('.oe-source').textContent()).includes(epoch), 'the source line gives another instant: ' + await modal.locator('.oe-source').textContent());
      check(JSON.stringify(await modal.locator('.cards b').allTextContents()) === JSON.stringify(first), 'it does not start with the uncertainty found: ' + await modal.locator('.cards b').allTextContents() + ' / ' + first);
      check((await modal.locator('.provenance').textContent()).includes('C_D·A/m = ' + b), 'the drag flown is not the one found');
      await point.fill(await point.getAttribute('max'));
      await fits(modal, 'OE-7 from a fit');
      await shot(lang + '-from-fit');
      await modal.locator('input.drag').uncheck();
      check(!(await note.textContent()).includes(b), 'without drag the drag found is still named');
      await close(modal);

      // A message without velocity rows is named as such; a whole one is a start.
      const file = page.locator('.pg-cdm input[type=file]');
      // the message's section is folded in the panel: its words are there without being seen
      const read = async (rates, from) => { await file.setInputFiles({ name: 'warning.cdm', mimeType: 'text/plain', buffer: Buffer.from(message(rates)) }); await page.locator('.pg-cdm-objects', { hasText: from }).waitFor({ state: 'attached', timeout: 30_000 }); };
      await read(false, 'SHORT');
      modal = await open(find7);
      check(await modal.locator('select.origin').evaluate((s, word) => s.options[2].disabled && s.options[2].text.includes(word), words.rates), 'a message without velocity rows is not named so');
      await close(modal);
      await read(true, 'WHOLE');
      modal = await open(find7);
      await modal.locator('select.origin').selectOption({ index: 2 });
      check((await modal.locator('.from-start').textContent()).includes('2026-12-21 07:00:00'), 'the closest approach is not named');
      await run(modal);
      await modal.locator('article input[type=range]').fill('0');
      const start = (await modal.locator('.cards b').allTextContents()).map(parseFloat);
      check([30, 400, 20].every((m, i) => Math.abs(start[i] / m - 1) < 0.01), 'it does not start with the message\'s uncertainty: ' + start);
      await fits(modal, 'OE-7 from a message');
      await shot(lang + '-from-message');
      await close(modal);
      checkErrors();
    } finally { await context.close(); }
  }
}
