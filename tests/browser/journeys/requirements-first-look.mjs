/**
 * What the requirements page shows first, and what becomes of its numbers on
 * the bench (S20 Phase 5, the owner's "go on mending" of 31 December 2026,
 * rulings U6, U4 and U11).
 *
 * - WHEN ANY ORBIT PASSES, the table begins with those that do: the box "only
 *   the orbits that pass" is ticked and a line says how many failing ones are
 *   hidden. The page's own first form passes 12 of 94, and the first of them was
 *   row 73, some 43,600 px down a phone. When none passes, every orbit is
 *   shown as before, and the page says that none does.
 * - THE ROW BESIDE THE BENCH marks a difference only where the reader can see
 *   one: "38.1 min / 38.1 min ≠" in the colour of a warning was two equal texts.
 * - A NUMBER THE PAGE WORKED OUT is marked as its own ("จากหน้าความต้องการ") on
 *   the bench, in four digits at most, until the student changes it; it was
 *   "yours", 6.008917 m².
 * - On a phone's card the Δv line keeps to the card's edge as the others do.
 * - AN ORBIT THAT PASSES HERE HAS NO WORD AGAINST ITS DOWNLINK OR ITS BATTERY
 *   on the bench: five of the twelve opened with "only 3.0 dB of margin, under
 *   the usual 3.0 dB", a rounding error of the last digit of a number that is
 *   sized to be 3 (the second round, ruling R5).
 * - The green bar that marks a passing row stood 1 px from its first number.
 */
import { BENCH, dictionary, install, MARK, satTools } from '../satellite-page.mjs';

export const timeoutMs = 300_000;

const digitsOf = (value) => value.replace(/^[^\d]*0*[.,]?0*/, '').replace(/[^\d]/g, '').length;

async function run(t, app) {
  await app.page.click('[data-k="rq:run"]');
  const done = await t.until(() => app.page.evaluate(() => !document.querySelector('[data-k="rq:stop"]') && !!document.querySelector('.brq-results [data-k="rq:only"]')), { timeoutMs: 150_000, intervalMs: 500 });
  return t.check(done, 'the table did not come');
}
const table = (page) => page.evaluate(() => ({
  only: document.querySelector('[data-k="rq:only"]')?.checked ?? null,
  meets: document.querySelectorAll('.brq-table tbody tr.meets').length, unmet: document.querySelectorAll('.brq-table tbody tr.unmet').length,
  text: [...document.querySelectorAll('.brq-results p, .brq-results button, .brq-results label')].filter((n) => n.checkVisibility()).map((n) => n.textContent.replace(/\s+/g, ' ').trim()),
}));

export default async function requirementsFirstLook(t) {
  // the page as it opens, on a Thai phone: its own first form
  const app = await t.open({ hash: '#/build/engineer/requirements', lang: 'th', viewport: { width: 390, height: 844 }, touch: true });
  const { page } = app, th = dictionary('th');
  if (!t.check(await page.waitForSelector('.brq-form', { timeout: 60_000 }).then(() => true, () => false), 'the requirements page did not open')) return;
  if (!await run(t, app)) return;
  let now = await table(page);
  const [all, pass] = (now.text.find((s) => (s.match(/\d+/g) ?? []).length >= 2) ?? '').match(/\d+/g).map(Number);
  t.log(`${pass} of ${all} orbits pass`);
  if (!t.check(pass > 0 && pass < all, `the first form should pass some orbits and fail others: ${pass} of ${all}`)) return;
  t.check(now.only === true, 'some orbits pass, and the box that shows only those is not ticked to begin with');
  t.check(now.unmet === 0 && now.meets === Math.min(pass, 40), `the table begins with ${now.unmet} failing orbits and ${now.meets} that pass`);
  const hidden = now.text.filter((s) => new RegExp(`(^|[^\\d])${all - pass}([^\\d]|$)`).test(s));
  t.check(hidden.length > 0, `no line says that ${all - pass} failing orbits are hidden: ${now.text.slice(0, 5).join(' | ').slice(0, 300)}`);
  await app.shot('first-look-th');

  // on the phone's cards every value keeps to the card's edge, the Δv one too
  const cards = await page.evaluate(() => [...document.querySelectorAll('.brq-table tbody tr')].slice(0, 12).flatMap((tr) => [...tr.querySelectorAll('td')].map((td) => {
    const r = document.createRange();
    r.selectNodeContents(td);
    const rects = [...r.getClientRects()].filter((q) => q.width > 0), box = td.getBoundingClientRect();
    return { label: td.dataset.label, right: Math.round(box.right - Math.max(...rects.map((q) => q.right))), left: Math.round(Math.min(...rects.map((q) => q.left)) - box.left) };
  })));
  // the card's cells have 4 px of padding
  const loose = cards.filter((c) => c.right > 8 && c.left > 8);
  t.check(loose.length === 0, `on a phone's card a value stands ${loose[0]?.right} px from the edge: ${[...new Set(loose.map((c) => c.label))].join(', ')}`);

  // the box still shows the failing ones
  if (now.only) {
    await page.locator('[data-k="rq:only"]').click();
    t.check(await t.until(async () => (await table(page)).unmet > 0, { timeoutMs: 5000 }), 'with the box unticked the failing orbits do not come');
    await page.locator('[data-k="rq:only"]').click();
  } else await page.locator('[data-k="rq:only"]').click();
  if (!t.check(await t.until(async () => { const x = await table(page); return x.meets > 0 && x.unmet === 0; }, { timeoutMs: 5000 }), 'the box does not leave only the orbits that pass')) return;

  // on a wide screen the green bar of a passing row stands clear of the row's first number
  await page.setViewportSize({ width: 1440, height: 900 });
  const first = await page.evaluate(() => {
    const cell = document.querySelector('.brq-table tbody tr.meets > :first-child'), r = document.createRange(), box = cell.getBoundingClientRect();
    r.selectNodeContents(cell);
    const bar = Number(/inset (\d+)px|(\d+)px 0px 0px 0px inset/.exec(getComputedStyle(cell).boxShadow)?.slice(1).find(Boolean) ?? 0) || Number.parseFloat(getComputedStyle(cell).borderLeftWidth);
    return { bar, clear: Math.min(...[...r.getClientRects()].filter((q) => q.width > 0).map((q) => q.left)) - box.left - bar };
  });
  t.log(`a passing row's bar is ${first.bar} px, and its first number stands ${first.clear.toFixed(1)} px from it`);
  t.check(first.clear >= 4, `the first number of a passing row stands ${first.clear.toFixed(1)} px from the row's green bar at 1440 px`);
  await page.setViewportSize({ width: 390, height: 844 });

  // every orbit that passes, opened in turn: the bench does not say that its margin is under itself
  const piece = (key) => th[key].split(/\{\w+\}/).map((x) => x.replace(/\s+/g, ' ').trim()).sort((a, b) => b.length - a.length)[0];
  const AGAINST = ['linkThin', 'linkNone', 'batteryDeep', 'battery'].map((k) => piece(`build.sat.warn.${k}`));
  const against = [];
  for (let k = 0; k < Math.min(pass, 40); k++) {
    if (!t.check(await page.waitForSelector('.brq-table tbody tr.meets .brq-open', { timeout: 15_000 }).then(() => true, () => false), 'the table did not come back')) return;
    const row = page.locator('.brq-table tbody tr.meets').nth(k);
    const name = (await row.innerText()).replace(/\s+/g, ' ').slice(0, 40);
    await row.locator('.brq-open').click();
    await page.waitForSelector(`${BENCH} #bsb-tab-power`, { timeout: 30_000 });
    for (const tab of ['power', 'radio']) {
      await page.click(`#bsb-tab-${tab}`);
      await page.waitForTimeout(150);
      const text = await page.evaluate((at) => document.querySelector(at).innerText.replace(/\s+/g, ' '), BENCH);
      const said = AGAINST.find((x) => text.includes(x));
      if (said) against.push(`row ${k + 1} (${name}): "${text.slice(Math.max(0, text.indexOf(said) - 60), text.indexOf(said) + 110)}"`);
    }
    await page.evaluate(() => { location.hash = '#/build/engineer/requirements'; });
  }
  t.check(against.length === 0, `${against.length} of the ${pass} orbits that pass open with a word against them: ${against.slice(0, 2).join(' | ')}`);

  // an orbit that passes, on the bench: what the page worked out is the page's, in four digits
  await page.locator('.brq-table tbody tr.meets .brq-open').first().click();
  if (!t.check(await page.waitForSelector(`${BENCH} #bsb-tab-power`, { timeout: 30_000 }).then(() => true, () => false), 'the row did not open on the bench')) return;
  await page.click('#bsb-tab-power');
  await satTools(app, 'th');
  const own = (path) => page.evaluate((p) => {
    const box = document.querySelector(`.bsb-grid:not([hidden]) [data-path="${p}"]`);
    let field = box;
    while (field.parentElement.querySelectorAll('input, select').length === 1) field = field.parentElement;
    const mark = window.__sat.marks().find((m) => m.path === p);
    return { value: box.value, words: [window.__sat.squash(field.innerText), mark?.name ?? ''].join(' ') };
  }, path);
  const yours = th['build.sat.origin.yours'];
  for (const path of ['power.arrayArea', 'power.batteryWh']) {
    const f = await own(path);
    t.check(f.words.includes('จากหน้าความต้องการ'), `${path} from the requirements page is marked "${f.words}"`);
    t.check(digitsOf(f.value) <= 4, `${path} from the requirements page shows ${digitsOf(f.value)} digits: ${f.value}`);
  }
  const area = page.locator(`${BENCH} [data-path="power.arrayArea"]`);
  await area.fill('7');
  await area.press('Tab');
  t.check(await t.until(async () => { const f = await own('power.arrayArea'); return f.words.includes(yours) && !f.words.includes('จากหน้าความต้องการ'); }, { timeoutMs: 5000 }),
    `a number the student changed is not marked as theirs: "${(await own('power.arrayArea')).words}"`);

  // back beside the bench: a line is marked as different only where its two texts are
  await page.evaluate(() => { location.hash = '#/build/engineer/requirements'; });
  if (t.check(await page.waitForSelector('.brq-compare-table tbody tr', { timeout: 15_000 }).then(() => true, () => false), 'the page does not set the row beside the bench')) {
    const lines = await page.$$eval('.brq-compare-table tbody tr', (rows) => rows.map((r) => {
      const [a, b] = [...r.querySelectorAll('td')].map((d) => d.textContent.replace(/[=≠≈]/g, '').replace(/\s+/g, ' ').trim());
      const probe = document.createElement('span');
      probe.style.color = 'var(--warn)';
      document.body.append(probe);
      const warn = getComputedStyle(probe).color;
      probe.remove();
      return { name: r.querySelector('th').firstChild.textContent, a, b, sign: /≠/.test(r.textContent), orange: [...r.querySelectorAll('td')].some((d) => getComputedStyle(d).color === warn), why: !!r.querySelector('.brq-why') };
    }));
    const equal = lines.filter((l) => l.a === l.b);
    t.check(lines.length >= 12 && equal.length > 0, `the row beside the bench has ${lines.length} lines, ${equal.length} of them equal`);
    t.check(equal.every((l) => !l.sign && !l.orange), `equal figures marked as different: ${equal.filter((l) => l.sign || l.orange).map((l) => `${l.name} ${l.a} / ${l.b}`).join(' | ')}`);
    t.check(lines.filter((l) => l.a !== l.b).every((l) => l.why), `a figure differs with no reason: ${lines.filter((l) => l.a !== l.b && !l.why).map((l) => `${l.name} ${l.a} / ${l.b}`).join(' | ')}`);
  }
  app.checkErrors();
  await app.context.close();

  // when none passes: every orbit is shown, and the page says so
  const none = await t.open({ hash: '#/build/engineer/requirements', viewport: { width: 1440, height: 900 } });
  if (!t.check(await none.page.waitForSelector('.brq-form', { timeout: 60_000 }).then(() => true, () => false), 'the requirements page did not open again')) return;
  await none.page.evaluate(install, MARK.en);
  await none.page.selectOption('[data-k="rq:template"]', 'gistda-theos2');
  await none.page.fill('[data-k="rq:gsd"]', '0.05');
  await none.page.press('[data-k="rq:gsd"]', 'Tab');
  if (!await run(t, none)) return;
  now = await table(none.page);
  t.check(now.meets === 0 && now.unmet > 0 && now.only === false, `with no orbit that passes the table shows ${now.meets} passing and ${now.unmet} failing, the box ${now.only ? '' : 'un'}ticked`);
  t.check(now.text.some((s) => /\b(none|no orbit|not one)\b/i.test(s)), `the page does not say that no orbit passes: ${now.text.slice(0, 4).join(' | ').slice(0, 300)}`);
  await none.shot('none-pass');
  none.checkErrors();
}
