/**
 * AF-4 (M-PLATFORM-085): a workspace backup cannot take the app online. A
 * backup whose profile asks for `orbitlab.dataMode: online` (someone else's
 * file can) is imported through the profile dialog as a new learner: the
 * preview says it is imported offline, and after the import and its
 * reload the data-sources button reads offline, the stored profile holds
 * offline, and no request leaves the page's own origin.
 */
import assert from 'node:assert/strict';
import { reloadDocument } from '../harness.mjs';

export const smoke = false;
export const timeoutMs = 180_000;

const ARCHIVE = Buffer.from(JSON.stringify({
  format: 'orbitlab.workspace', version: 1, exportedAt: '2026-11-29T12:00:00.000Z',
  profiles: [{ id: 'theirs', name: 'Their learner', values: { 'orbitlab.dataMode': 'online', 'orbitlab.lang': 'en' } }],
  media: { included: false, reason: 'separate-binary-export' },
}, null, 2));

export default async function importOffline(t) {
  const app = await t.open({ hash: '#/lessons', contextOptions: { serviceWorkers: 'block' } });
  const { page } = app;
  const origin = new URL(page.url()).origin;
  const outside = [];
  page.on('request', (r) => { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.origin !== origin) outside.push(u.host); });
  t.check(await page.locator('#btn-data-mode').getAttribute('data-mode') === 'offline', 'the app did not open offline');

  await page.locator('#btn-profile').click();
  const dialog = page.locator('#profile-dialog');
  await dialog.waitFor({ state: 'visible', timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Profile backups', exact: true }).click();
  const input = dialog.locator('.profile-file-picker').filter({ has: page.getByRole('button', { name: 'Import a workspace backup', exact: true }) }).locator('input');
  await input.setInputFiles({ name: 'theirs.orbitlab-workspace.json', mimeType: 'application/json', buffer: ARCHIVE });
  await dialog.getByLabel('Import destination', { exact: true }).waitFor();
  const preview = await dialog.innerText();
  t.check(/This file asked for online data; it is imported offline\./.test(preview), 'the preview does not say the file is imported offline');
  await dialog.getByLabel('Name for the new learner', { exact: true }).fill('Their learner');
  await reloadDocument(page, dialog.getByRole('button', { name: 'Import the reviewed file', exact: true }), app.ready);

  const record = await page.evaluate(() => {
    const id = sessionStorage.getItem('orbitlab.profiles.selected.v1');
    return JSON.parse(localStorage.getItem(`orbitlab.profile.v1.${id}`));
  });
  assert.equal(record.name, 'Their learner', 'the imported learner is not the one open after the import');
  t.check(record.values['orbitlab.dataMode'] === 'offline', `the imported profile stores the data mode ${record.values['orbitlab.dataMode']}`);
  t.check(await page.locator('#btn-data-mode').getAttribute('data-mode') === 'offline', 'the data-sources button does not read offline after the import');
  // the Orbit page asks for the satellite catalogue: offline, from the bundled snapshot
  await page.evaluate(() => { location.hash = '#/orbit/explore'; });
  await page.waitForTimeout(6000);
  t.check(outside.length === 0, `requests left the page after the import: ${[...new Set(outside)].join(', ')}`);
  t.log('preview line shown; stored', record.values['orbitlab.dataMode'], '; outside requests', outside.length);
  app.checkErrors();
}
