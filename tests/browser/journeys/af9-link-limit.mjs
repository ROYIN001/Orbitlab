/**
 * AF-9 (M-PLATFORM-086): a mission link has a size limit. A made-up `?m=`
 * parameter that deflates 5 MB of zeros into a few kB, and one over 16 000
 * characters, each open the app at once with the usual "nothing in the link
 * could be used" notice, the page mission unchanged, and the tab responsive.
 */
import { deflateRawSync } from 'node:zlib';

export const smoke = false;
export const timeoutMs = 180_000;

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export default async function linkLimit(t) {
  const cases = [
    { what: 'a 5 MB bomb', param: `z${b64url(deflateRawSync(Buffer.alloc(5_000_000)))}` },
    { what: 'a parameter of 16 001 characters', param: `z${'A'.repeat(16_000)}` },
  ];
  for (const c of cases) {
    t.log(`${c.what}: ${c.param.length} characters`);
    const app = await t.open({ hash: '#/launch/explore' });
    const { page } = app;
    const started = Date.now();
    await page.goto(`${t.base}?m=${c.param}#/launch/explore`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    await app.ready();
    const notice = await t.until(async () => await page.evaluate(() => /could be used as a mission/.test(document.body.textContent)), { timeoutMs: 20_000 });
    t.log(`${c.what}: notice after ${Date.now() - started} ms`);
    t.check(notice, `${c.what}: no "nothing in the link could be used" notice`);
    const heap = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null);
    if (heap !== null) t.log(`${c.what}: JS heap ${(heap / 1e6).toFixed(1)} MB`);
    t.check(heap === null || heap < 200e6, `${c.what}: the tab's heap grew to ${(heap / 1e6).toFixed(0)} MB`);
    app.checkErrors();
    await app.context.close();
  }
}
