/** Prototype only: the uncertainty tool started from an imported history of element sets. */
import { readFileSync } from 'node:fs';
export const timeoutMs = 1_500_000;

const stored = JSON.parse(readFileSync(new URL('../../fixtures/astro/tools/history/orekit-history.json', import.meta.url), 'utf8'));
const fileOf = (name, label) => Buffer.from(stored.histories.find(h => h.name === name).lines.map(([a, b]) => `${label}\n${a}\n${b}\n`).join(''));

export default async function proto(t) {
  for (const [lang, width, title, height, history, label, pick] of [
    ['th', 1280, 'ความไม่แน่นอนของตำแหน่ง', 1700, 'station', 'ISS (HISTORY)', null],
    ['en', 1280, 'Position uncertainty', 1700, 'sun-synchronous', 'SSO (HISTORY)', '7'],
    ['th', 390, 'ความไม่แน่นอนของตำแหน่ง', 3100, 'station', 'ISS (HISTORY)', null],
    ['ru', 390, 'Неопределённость положения', 3300, 'navigation', 'NAV (HISTORY)', null],
  ]) {
    const app = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height }, touch: width === 390 });
    const { page, context } = app;
    try {
      await page.locator('.pg-mode').last().click();
      await page.locator('.pg-sky-import input[type=file]').setInputFiles({ name: history + '-history.tle', mimeType: 'text/plain', buffer: fileOf(history, label) });
      const trigger = page.getByRole('button', { name: title, exact: true });
      await trigger.waitFor({ timeout: 60_000 });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      const modal = page.getByRole('dialog', { name: title });
      const result = modal.locator('article');
      const chart = result.locator('.chart svg');
      await chart.waitFor({ timeout: 180_000 });
      if (pick) {
        await modal.locator('select.window').selectOption({ index: 0 });
        await modal.locator('.go').click();
        await chart.waitFor({ timeout: 180_000 });
      }
      console.log(lang, width, history, JSON.stringify({
        source: await modal.locator('.oe-source').textContent(),
        origin: await modal.locator('select.origin').evaluate(s => s.selectedOptions[0].text),
        info: await result.locator('.info').textContent(),
        cards: await result.locator('.cards b').allTextContents(),
        rows: await result.locator('tbody tr').evaluateAll(rs => rs.map(r => [...r.cells].map(c => c.textContent))),
        history: await result.locator('.history dd').allTextContents(),
        inward: await result.locator('.inward').textContent(),
        size: await result.locator('.size').textContent(),
        overflow: await modal.evaluate(d => d.scrollWidth > d.clientWidth + 1),
      }));
      await app.shot(lang + '-' + width + '-' + history);
      app.checkErrors();
    } finally { await context.close(); }
  }
}
