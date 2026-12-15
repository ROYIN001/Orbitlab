/** Nine-part CubeSat on the real Structure screen, including the Orbit and Lifetime read-backs. */
export const smoke = true;
export const timeoutMs = 360_000;

async function ready(page, mode, model = 'cubesat') {
  await page.waitForFunction(([m, a]) => {
    const s = window.orbitlab?.structure?.section;
    return s?.store.model === m && s.store.mode === a && s.stage.ready() && s.stage.viewer.settled()
      && s.store.load[m].state === 'ready' && !document.querySelector('.structure-screen .st-status')?.textContent;
  }, [model, mode], { timeout: 90_000 });
}

const byKey = (page) => (key) => page.locator(`.structure-screen [data-k="${key}"]`);
const fits = (page) => page.evaluate(() => {
  const section = document.querySelector('.structure-screen');
  const fitsRow = (selector) => {
    const boxes = [...section.querySelectorAll(selector)].map((e) => e.getBoundingClientRect());
    return boxes.every((r, i) => r.left >= 0 && r.right <= innerWidth + 1 && boxes.slice(i + 1).every((s) =>
      s.left >= r.right - 1 || r.left >= s.right - 1 || s.top >= r.bottom - 1 || r.top >= s.bottom - 1));
  };
  const across = fitsRow('.st-model, .st-tab') && fitsRow('.st-name, .st-design, .st-scale:not([hidden])');
  const inside = [...section.querySelectorAll('.st-layout, .st-stage-head, .st-bar, .st-strip')].every((e) => e.scrollWidth <= e.clientWidth + 1);
  return across && inside && section.scrollWidth <= section.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1;
});

export default async function cubeSat(t) {
  // Reload constructs the featured mission from the current UTC minute.
  // Give it the same input each time so we can compare even milliseconds.
  const app = await t.open({ hash: '#/structure/explore/cubesat', viewport: { width: 1440, height: 900 },
    lang: 'th', fixedTime: new Date('2026-12-15T16:32:57Z'), contextOptions: { reducedMotion: 'reduce' } });
  const { page } = app, k = byKey(page);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  const mission = () => page.evaluate(() => {
    const m = window.orbitlab.panel.missionState();
    return JSON.stringify([m.vehicleId, m.siteId, m.payloadMass, m.satelliteId, m.launchTime, m.orbit]);
  });
  const text = async (sel) => (await page.locator(sel).first().textContent())?.trim() ?? '';
  const count = () => page.locator('.st-asm progress').evaluate((p) => p.value);
  const fig = async (key) => parseFloat(await text(`[data-fig="${key}"]`));
  await ready(page, 'explore');
  const before = await mission();
  t.check(await page.locator('.st-models a').count() === 3 && await fits(page), 'all three models are available');
  t.check(await page.locator('.st-name').count() === 9, 'the nine assembly labels are on the picture');
  await app.shot('explore');
  // Select an actual visible mesh, then the matching row in the parts list.
  await k('explode').press('End');
  await ready(page, 'explore');
  const point = await page.evaluate(() => window.orbitlab.structure.section.stage.where('battery'));
  await page.mouse.click(point.x, point.y);
  await k('name:battery').and(page.locator('[aria-pressed="true"]')).waitFor();
  t.check((await text('.st-info h2')) === 'แบตเตอรี่', 'a press on the cell pack selects the battery');
  await k('side:list').click();
  t.check(await k('node:battery').getAttribute('aria-pressed') === 'true', 'the list marks the same battery');
  await k('node:eps').click();
  await k('list:info').click();
  t.check((await text('.st-info h2')) === 'แผงจัดการไฟฟ้า', 'list to picture and card');
  await k('reset').click();
  await k('fairing').press('End');
  await ready(page, 'explore');
  t.check(await page.evaluate(() => window.orbitlab.structure.section.store.view.open === 1), 'the fixed panels slide aside for inspection');
  await k('reset').click();
  await k('mode:assemble').click();
  await ready(page, 'assemble');

  const choose = async (id, slot) => {
    await k(`tray:${id}`).click();
    await k('slot').selectOption(slot);
  };
  const install = async (id) => {
    await choose(id, id);
    if (['solar-left', 'solar-right', 'payload'].includes(id)) await k('turn').click();
    await k('install').click();
  };
  const refused = async (message) => {
    await k('install').click();
    t.check(await page.locator('.st-bar .st-msg-no').count() === 1 && await count() === 0, message);
    await k('putDown').click();
  };
  await choose('battery', 'battery');
  await refused('a missing plate and power board block installation');
  await choose('frame', 'eps');
  await refused('a wrong location is refused');
  await install('frame');
  await choose('solar-left', 'solar-left');
  await k('install').click();
  t.check(await count() === 1 && await page.locator('.st-msg-no').count() > 0, 'a reversed panel stays in hand');
  await k('turn').click();
  await k('install').click();
  await k('undo').click();
  t.check(await count() === 1, 'undo removes the last part');
  for (const id of ['mounting-panel', 'computer', 'radio', 'eps']) await install(id);
  await app.shot('assemble');
  await k('depth:engineer').click();
  await ready(page, 'assemble');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page, 'assemble');
  t.check(await count() === 5, 'the partial assembly survived a level change and reload');
  for (const id of ['battery', 'solar-left', 'solar-right', 'payload']) await install(id);
  await k('asm-done').waitFor();
  t.check(await count() === 9 && await page.locator('.st-done').count() === 1, 'complete by the reference rules');
  await app.shot('complete');
  await k('asm-done').click();
  await ready(page, 'explore');
  t.check(await page.evaluate(() => window.orbitlab.structure.section.store.view.open === 1), 'look inside opens the finished satellite');
  await k('mode:assemble').click();
  await ready(page, 'assemble');
  await k('create').click();
  await ready(page, 'experiment');
  t.check(await k('payload:camera').isDisabled() && await fig('mass') === 1.69, 'the reference is fixed');
  await k('create').click();
  await k('payload:camera').check();
  await ready(page, 'experiment');
  t.check(await fig('mass') === 1.96 && await fig('demand') === 16 && await fig('minCharge') === 0
    && (await text('.st-verdict')).includes('9.85') && await page.locator('.st-verdict.st-short').count() === 1, '8 Wh camera has two outages');
  t.check((await page.locator('.st-strip-chart .st-chart-tick').allTextContents()).slice(0, 5).join() === '0,60,95,155,190',
    'the curve names both light and shadow boundaries including the final minute');
  await app.shot('shortfall');
  await k('minute').press('End');
  t.check((await text('.st-panel output')).includes('190.0') && (await text('.st-panel output')).includes('0.00'), 'the end of the curve reads zero');
  await k('battery:large').check();
  await ready(page, 'experiment');
  t.check(await fig('mass') === 2.26 && await fig('bomMass') === 2.26 && await fig('capacity') === 24 && await fig('minCharge') === 5.06
    && await page.locator('.st-verdict.st-ok').count() === 1 && (await text('.st-panel output')).includes('5.06'), '24 Wh camera covers the two cycles, including the selected time');
  t.check(await page.locator('.st-bom tr.is-changed').count() === 2 && await page.locator('.st-name.is-changed').count() === 2
    && await page.locator('.st-bom [data-k^="bom:"]').count() === 9, 'two changed assemblies on the picture and in the inventory');
  await app.shot('camera');
  await k('show:reference').click();
  t.check(await fig('mass') === 1.69 && await k('battery:large').isDisabled(), 'compare with the intact reference');
  await k('show:mine').click();
  await k('model:edusat').click();
  await ready(page, 'explore', 'edusat');
  await k('mode:experiment').click();
  await ready(page, 'experiment', 'edusat');
  await k('create').click();
  await k('payload:camera-night').check();
  await k('model:cubesat').click();
  await ready(page, 'experiment');
  t.check(await fig('mass') === 2.26 && (await text('.st-go [data-send="mass"]')).startsWith('2.26') && !await k('go:launch').count(), 'CubeSat returns with its own design and an Orbit-only preview');
  await k('go:orbit').click();
  await page.locator('#orbit-playground .pg-handoff dd').first().waitFor({ timeout: 60_000 });
  const held = await page.evaluate(() => {
    const p = window.orbitlab.playground;
    return { ...p.heldHandoff(), ...p.handoff.spacecraft, label: p.handoff.label, elements: p.handoff.elements };
  });
  t.check(held.kind === 'cubesats' && held.label.startsWith('CubeSat 3U') && Math.abs(held.mass - 2.26) < 0.0005
    && Math.abs(held.analysisMass - 2.26) < 0.0005 && held.area === 0.035 && held.propulsion === null && held.elements === 'mean'
    && Math.abs(held.perigeeAlt - 500000) < 1000 && Math.abs(held.apogeeAlt - 500000) < 1000
    && Math.abs(held.inclination - 51.6) < 0.05, `Orbit loaded ${JSON.stringify(held)}`);
  t.check((await text('#orbit-playground .pg-handoff dd')).startsWith('2.26'), 'the Orbit card preserves the two decimal places of the mass');
  await page.locator('#orbit-playground .pg-handoff dd').first().scrollIntoViewIfNeeded();
  await app.shot('received');
  await page.locator('.pg-life-btn').click();
  await page.locator('#btn-lifetime-run').waitFor();
  const inputs = await page.evaluate(() => window.orbitlab.lifetime.inputs());
  t.check(Math.abs(inputs.mass - 2.26) < 0.0005 && inputs.area === 0.035 && inputs.cd === 2.2 && inputs.cr === 1.3, 'Lifetime reads the same mass and coefficients');
  await app.shot('lifetime');
  await page.keyboard.press('Escape');
  await page.goBack();
  await ready(page, 'experiment');
  t.check(await page.locator('.st-go [data-check="ok"]').count() === 1 && (await text('.st-go [data-held]')).includes('2.260'), 'Back shows the checked receipt');
  await k('payload:radio').check();
  t.check(await fig('mass') === 1.99 && await fig('demand') === 5 && !await page.locator('.st-go [data-check]').count()
    && await page.locator('.st-go .st-msg-no').count() === 1, 'a change withdraws the obsolete receipt');
  await page.goForward();
  await page.waitForFunction(() => location.hash.startsWith('#/orbit'));
  t.check(await page.evaluate(() => window.orbitlab.playground.handoff === null && window.orbitlab.playground.heldHandoff() === null), 'Forward cannot reopen the previous design');
  await page.goBack();
  await ready(page, 'experiment');
  t.check(await mission() === before, 'Launch still holds its own mission');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ready(page, 'experiment');
  t.check(await fig('mass') === 1.99 && await k('battery:large').isChecked() && await k('payload:radio').isChecked(), 'CubeSat copy survives reload');
  await k('restore').click();
  t.check(await fig('mass') === 1.69 && await k('battery:small').isChecked(), 'reset only this copy');
  // Replace the received CubeSat with an EduSat. Editing the first must leave the second alone.
  await k('go:orbit').click();
  await page.locator('#orbit-playground .pg-handoff dd').first().waitFor();
  await page.goBack();
  await ready(page, 'experiment');
  await k('model:edusat').click();
  await ready(page, 'experiment', 'edusat');
  t.check(await k('payload:camera-night').isChecked() && !await page.locator('.st-go [data-check]').count(), 'EduSat retains its night camera and has no CubeSat receipt');
  await k('go:orbit').click();
  await page.locator('#orbit-playground .pg-handoff dd').first().waitFor();
  await page.goBack();
  await ready(page, 'experiment', 'edusat');
  await k('model:cubesat').click();
  await ready(page, 'experiment');
  t.check(!await page.locator('.st-go [data-check]').count(), 'the superseded CubeSat receipt is no longer current');
  await k('battery:large').check();
  t.check(await page.evaluate(() => {
    const p = window.orbitlab.playground;
    return p.handoff?.label.startsWith('EduSat-3U') && !!p.heldHandoff();
  }), 'a later Orbit hand-off survives an edit to CubeSat');
  t.check(await mission() === before, 'Launch still holds its own mission after editing CubeSat again');
  await k('go:orbit').click();
  await page.locator('#orbit-playground .pg-handoff dd').first().waitFor();
  await page.goBack();
  await ready(page, 'experiment');
  await k('model:edusat').click();
  await ready(page, 'experiment', 'edusat');
  t.check(!await page.locator('.st-go [data-check]').count()
    && await page.locator('.st-go .st-msg-no').count() === 1, 'EduSat also recognises that Orbit is showing the other model');
  t.check(errors.length === 0, `console errors: ${errors.join(' | ')}`);
  app.checkErrors();
  await app.context.close();

  const mobile = await t.open({ hash: '#/structure/watch/cubesat/assemble', viewport: { width: 320, height: 700 }, touch: true, lang: 'th', contextOptions: { reducedMotion: 'reduce' } });
  const phone = mobile.page, tap = byKey(phone);
  await ready(phone, 'assemble');
  t.check(await fits(phone), 'models and activities fit at 320 CSS pixels');
  for (let i = 0; i < 9; i++) await tap('asm-next').tap();
  await tap('asm-done').waitFor();
  await tap('create').tap();
  await ready(phone, 'experiment');
  await tap('create').tap();
  await tap('payload:camera').tap();
  await phone.locator('.st-verdict.st-short').waitFor();
  t.check(await fits(phone) && await tap('payload:camera').isChecked(), 'a complete tap-only assembly and experiment on a narrow phone');
  await tap('model:cubesat').scrollIntoViewIfNeeded();
  await mobile.shot('phone');
  for (const [lang, word, mass] of [['en', 'Camera', '1.96'], ['ru', 'Камера', '1,96']]) {
    await phone.locator('#lang-select').selectOption(lang);
    await phone.locator('.st-option.is-on strong').filter({ hasText: word }).waitFor();
    await ready(phone, 'experiment');
    t.check(await fits(phone) && (await phone.locator('[data-fig="mass"]').textContent()).includes(mass)
      && await tap('payload:camera').isChecked(), `${lang} keeps the selected camera, localised mass and narrow layout`);
  }
  await mobile.shot('phone-ru');
  for (const [width, height] of [[568, 320], [621, 320], [667, 375], [800, 600], [1024, 700]]) {
    await phone.setViewportSize({ width, height });
    await phone.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await ready(phone, 'experiment');
    if (width === 568) {
      await tap('battery:large').tap();
      await phone.locator('.st-verdict.st-ok').waitFor();
    }
    t.check(await fits(phone) && await phone.locator('.st-name').count() === 2,
      `models, activities, labels and power chart fit ${width}×${height} in Russian`);
  }
  mobile.checkErrors();
}
