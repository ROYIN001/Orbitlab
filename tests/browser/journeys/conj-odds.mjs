/**
 * Close approaches and the estimate behind them (S20 Phase 5, topic 7): the catalogue does not wait for the objects'
 * own factors and takes them when they come; the odds stand as they were found when another size is typed; two objects
 * that meet slowly get none.
 *
 * A clock and element sets of its own (THEOS-2's of 2026-12-27, one that crosses its path and one that meets it slowly), so that
 * nothing depends on the day's catalogue. The service worker is blocked so that the page's request reaches the route.
 */
import { readFileSync } from 'node:fs';

export const timeoutMs = 240_000;

const { fields, sets } = JSON.parse(readFileSync(new URL('../../fixtures/uncertainty/sets.json', import.meta.url), 'utf8'));
const theos2 = Object.fromEntries(fields.map((f, k) => [f, sets['58016'].at(-1)[k]]));
/** Its orbit turned by 70 degrees, passing 2.7 km from it in the first day; and by 2 degrees, meeting it near the poles at 261 m/s, 1.8 km away. */
const crossing = { ...theos2, OBJECT_NAME: 'CROSSING', NORAD_CAT_ID: 88888, RA_OF_ASC_NODE: theos2.RA_OF_ASC_NODE + 70, MEAN_ANOMALY: 281.72 };
const abreast = { ...theos2, OBJECT_NAME: 'ABREAST', NORAD_CAT_ID: 88889, RA_OF_ASC_NODE: theos2.RA_OF_ASC_NODE + 2, MEAN_ANOMALY: theos2.MEAN_ANOMALY + 0.26 };
const FACTORS = {
  format: 'orbitlab.snapshot', version: 1, dataset: 'setScatter', asOf: '2026-12-28T00:00:00.000Z', fetched: '2026-12-28T00:00:00.000Z',
  source: { name: 'test', url: 'https://celestrak.org/' }, data: { to: '2026-12-28T00:00:00.000Z', days: 30, factors: { 58016: [1.2, 3.4, 0.55], 88888: [1, 1, 1], 88889: [1, 1, 1] } },
};

const CASES = [
  { lang: 'th', width: 1366, near: 'โอกาสผ่านใกล้กว่า 2 กม. ', range: 'ความน่าจะเป็นที่จะชนกัน: ', slow: 'ต่ำกว่า 500 ม./วินาที', usual: 'ไม่มีผลเทียบชุดค่าของวัตถุนี้เอง', own: '×\u00a03.4 ตามแนวโคจร' },
  { lang: 'en', width: 320, near: 'chance of passing within 2 km ', range: 'Probability of a collision: ', slow: 'less than 500 m/s', usual: 'there is no comparison of this object\'s own element sets', own: '×\u00a03.4 along the track' },
];

export default async function conjOdds(t) {
  for (const { lang, width, near, range, slow, usual, own } of CASES) {
    const { page, context, checkErrors, shot } = await t.open({
      hash: '#/orbit/engineer', lang, viewport: { width, height: width === 320 ? 640 : 850 }, touch: width === 320, fixedTime: new Date('2026-12-28T06:00:00Z'),
      contextOptions: { serviceWorkers: 'block' },
    });
    try {
      const check = (v, message) => t.check(v, lang + ' · ' + message);
      let send, asked = 0;
      const sent = new Promise((r) => { send = r; });
      await page.route(/\/data\/set-scatter\.json/, async (route) => { asked++; await sent; await route.fulfill({ json: FACTORS }); });
      await page.locator('.pg-mode').last().click();
      const read = async (name, list) => {
        await page.locator('.pg-sky-import input[type=file]').setInputFiles({ name: name + '.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(list)) });
        await page.locator('.pg-facts-title', { hasText: 'THEOS-2' }).first().waitFor({ timeout: 60_000 });
      };
      // the satellites are there while the factors are not
      await page.locator('.pg-facts-title').first().waitFor({ timeout: 60_000 });
      check(await t.until(() => asked === 1, { timeoutMs: 20_000, intervalMs: 100 }), 'the factors were asked for ' + asked + ' times');
      await read('crossing', [theos2, crossing]);
      const estimate = page.locator('.pg-unc');
      check((await estimate.textContent()).includes(usual), 'without its factors: ' + await estimate.textContent());
      send();
      check(await t.until(async () => (await estimate.textContent()).includes(own), { timeoutMs: 20_000, intervalMs: 200 }), 'the factors did not reach the object on screen: ' + await estimate.textContent());

      const conj = page.locator('.pg-conj'), rows = (name) => conj.locator('.pg-conj-list li').filter({ hasText: name });
      const run = async (name) => { await conj.locator('> button.watch-btn').click(); await rows(name).first().waitFor({ timeout: 90_000 }); };
      await conj.locator('> summary').click();
      await run('CROSSING');
      const text = await rows('CROSSING').first().innerText();
      const chance = text.slice(text.indexOf(near) + near.length).split('\n')[0];
      // with each object's own factors; without them it is 23
      check(text.includes(near) && chance === '≈\u00a034\u00a0%', 'the chance of passing within 2 km: ' + text);
      check(text.includes(range) && /\s10⁻[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(text.slice(text.indexOf(range))), 'no range for the probability of a collision: ' + text);
      check(await conj.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'horizontal overflow');
      await shot(lang + '-crossing');

      // another size: what was found keeps the size it was found with, and says it is of before
      const radius = conj.locator('.pg-tool-row input[type=number]');
      await radius.fill('60');
      await radius.press('Tab');
      check(await rows('CROSSING').first().innerText() === text, 'a size typed later changed a row already found: ' + await rows('CROSSING').first().innerText());
      check(await conj.locator('.pg-result-stale').isVisible(), 'a size typed later did not mark the list as of before');
      await conj.locator('> button.watch-btn').click();
      check(await t.until(async () => (await rows('CROSSING').count()) > 0 && (await rows('CROSSING').first().innerText()) !== text, { timeoutMs: 90_000, intervalMs: 200 }), 'the new size did not reach the odds');
      check((await rows('CROSSING').first().innerText()).includes(near + chance), 'the size changed the chance of passing within 2 km');

      await read('abreast', [theos2, abreast]);
      await run('ABREAST');
      const abreastRow = await rows('ABREAST').first().innerText();
      check(abreastRow.includes(slow) && !abreastRow.includes('%') && !abreastRow.includes(range), 'odds for two that meet slowly: ' + abreastRow);
      await shot(lang + '-abreast');
      checkErrors();
    } finally { await context.close(); }
  }
}
