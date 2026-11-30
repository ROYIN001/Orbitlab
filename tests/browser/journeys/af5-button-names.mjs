/**
 * AF-5 (M-LAUNCH-089, WCAG 2.5.3): a button that shows a word is named by
 * that word, in each of the three languages, so a voice-control user can say
 * what they see; its tooltip stays as its description. Read through the
 * accessibility tree (`getByRole` with the exact name): Cinematic, Live and
 * Setup with a flight running in Engineer; Setup also at 1100 px, where the layout hides
 * its word and `aria-labelledby` still names it; Abort (shown only for a crewed
 * Soyuz in Engineer) by its attributes.
 */
import { readFileSync } from 'node:fs';

export const smoke = false;
export const timeoutMs = 300_000;

const KEYS = { cinematic: 'ctl.camera.cinematic', live: 'ctl.live', setup: 'ctl.setup', abort: 'ctl.abort' };
/** One entry of a dictionary, read from its source (single-quoted, as the dictionaries are written). */
function word(lang, key) {
  const src = readFileSync(new URL(`../../../src/i18n/${lang}.ts`, import.meta.url), 'utf8');
  const m = new RegExp(`'${key.replace(/\./g, '\\.')}': '((?:[^'\\\\]|\\\\.)*)'`).exec(src);
  if (!m) throw new Error(`${lang}: no ${key}`);
  return m[1].replace(/\\'/g, "'");
}

export default async function buttonNames(t) {
  for (const lang of ['en', 'th', 'ru']) {
    const app = await t.open({ hash: '#/launch/engineer', lang, viewport: { width: 1440, height: 900 } });
    const { page } = app;
    await app.mcp('launch_mission', {});
    await t.until(async () => (await app.mcp('read_flight_state')).playing, { timeoutMs: 60_000 });
    const named = async (key, where) => {
      const name = word(lang, key);
      const ok = await t.until(async () => (await page.getByRole('button', { name, exact: true }).count()) > 0, { timeoutMs: 10_000 });
      t.check(ok, `${lang}${where}: no button is named "${name}" (${key})`);
    };
    for (const k of ['cinematic', 'live', 'setup']) await named(KEYS[k], '');
    // the description is the tooltip: still there
    t.check(!!(await page.locator('#btn-cinematic').getAttribute('title')), `${lang}: #btn-cinematic lost its tooltip`);
    // at 1180 px and narrower the setup button's word is hidden (src/style.css); its name stays the word
    await page.setViewportSize({ width: 1100, height: 900 });
    t.check(await page.locator('#btn-setup > span:last-child').evaluate((el) => getComputedStyle(el).display) === 'none', `${lang}: the setup word is not hidden at 1100 px (the check below says nothing)`);
    await named(KEYS.setup, ' at 1100 px');
    const abort = await page.locator('#btn-abort').evaluate((el) => ({ label: el.getAttribute('aria-label'), text: el.textContent.trim() }));
    t.check(abort.label === null && abort.text === word(lang, KEYS.abort), `${lang}: #btn-abort is not named by its word (${JSON.stringify(abort)})`);
    t.log(`${lang}: named`, Object.values(KEYS).map((k) => word(lang, k)).join(', '));
    app.checkErrors();
    await app.context.close();
  }
}
