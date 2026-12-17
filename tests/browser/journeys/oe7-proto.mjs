/** Prototype only: opens the uncertainty tool and takes pictures for the owner. */
export const timeoutMs = 1_500_000;

export default async function proto(t) {
  for (const [lang, width, title, growth, hours, height] of [
    ['th', 1280, 'ความไม่แน่นอนของตำแหน่ง', null, null, 1500],
    ['en', 1024, 'Position uncertainty', null, null, 1500],
    ['ru', 390, 'Неопределённость положения', null, null, 2500],
    ['th', 390, 'ความไม่แน่นอนของตำแหน่ง', null, null, 2500],
    ['en', 1280, 'Position uncertainty', '300000', '72 h', 1500],
  ]) {
    const app = await t.open({ hash: '#/orbit/engineer', lang, viewport: { width, height }, touch: width === 390 });
    const { page, context } = app;
    try {
      await page.locator('.pg-mode').last().click();
      const trigger = page.getByRole('button', { name: title, exact: true });
      await trigger.waitFor({ timeout: 60_000 });
      await trigger.scrollIntoViewIfNeeded();
      await app.shot(lang + '-' + width + '-sky');
      await trigger.click();
      const modal = page.getByRole('dialog', { name: title });
      const result = modal.locator('article');
      const chart = result.locator('.chart svg');
      await chart.waitFor({ timeout: 120_000 });
      if (growth) {
        await modal.locator('input.growth').fill(growth);
        await modal.locator('select.span').selectOption({ label: hours });
        await modal.locator('.go').click();
        await chart.waitFor({ timeout: 180_000 });
      }
      console.log(lang, width, JSON.stringify({
        source: await modal.locator('.oe-source').textContent(),
        inputs: await modal.locator('.grid input').evaluateAll(xs => xs.map(x => x.value)),
        cards: await result.locator('.cards b').allTextContents(),
        rows: await result.locator('tbody tr').evaluateAll(rs => rs.map(r => [...r.cells].map(c => c.textContent))),
        inward: await result.locator('.inward').textContent(),
        size: await result.locator('.size').textContent(),
        long: await result.locator('.long').isVisible(),
        overflow: await modal.evaluate(d => d.scrollWidth > d.clientWidth + 1),
      }));
      await app.shot(lang + '-' + width + (growth ? '-long' : ''));
      app.checkErrors();
    } finally { await context.close(); }
  }
}
