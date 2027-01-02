/**
 * The satellite designer's answers, as a student meets them (S20 Phase 5, the
 * owner's "go on mending" of 31 December 2026, rulings U5, U7, U8 and U9).
 *
 * - ON A PHONE the boxes come soon: name, glance, what fails or is warned of,
 *   the controls, the figures, and only then the notes, "Send to Orbit", "Fly
 *   it" and the saved designs. They began 3,336 px down on Thaicom 8.
 * - "WHAT IS AN ESTIMATE" begins with the design's own estimated numbers, by
 *   name; the method's notes have a heading of their own, each a line that
 *   opens, the array's beginning with its result.
 * - A FAILING FIGURE in the glance carries its sentence's own sign. A number the
 *   page refuses is told with what it may be, in the sentence and under its box,
 *   and the box says so to a screen reader. A design with no name says why Save
 *   is grey.
 * - THE QUESTION about unsaved changes stands beside the menu that was used, and
 *   Cancel and Escape put the keyboard and the page back there: it was 2,700 px
 *   down on a desktop, 6,700 on a phone.
 * - "FLY IT" begins with the rocket that really launched the satellite, where the
 *   app has that very one and it can lift it, and says it is; none of the seven
 *   opens on a red "Not flyable as set" for a rocket the student did not pick.
 *   Of the four whose rocket the app does not have it names the one that the menu
 *   shows as chosen; and where the box says that this one cannot fly the
 *   satellite (GOES-16 on Soyuz-2.1a), so does that note, until the student
 *   chooses one that can.
 * - A TURN OF THE PLANE is flown ahead (plan §7.4): the rockets on which GOES-16
 *   misses stand after those on which it arrives, Atlas V 551's sentence says by
 *   how much, and the Launch section has the same words at once.
 * - A ROCKET TOO SMALL FOR THE SATELLITE by the page's own estimate stands last
 *   (plan §7.5), under a line that says so, from the first drawing to the last:
 *   for GOES-16 Proton-M, with which its list once began, Angara-A5 and Long
 *   March 3B/E. Picked, each says "does not fit", and the first of the list does not.
 */
import { EXPLORE, FLOWN, dictionary, pick, satTools, toLevel } from '../satellite-page.mjs';

export const timeoutMs = 300_000;

const at = (key) => `${EXPLORE} [data-k="${key}"]`;
const set = async (page, key, value) => { await page.fill(at(key), String(value)); await page.press(at(key), 'Tab'); };
/** What a text of the dictionary says where its places are filled in, or null where `text` is not that one. */
const filled = (template, text) => {
  const at = new RegExp(`^${template.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? `(?<${part}>.+?)` : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`);
  return at.exec(text)?.groups ?? null;
};
const settled = (t, page) => t.until(async () => !(await page.$(`${EXPLORE} .bsat-glance.stale`)), { timeoutMs: 15_000 });

/** Where the page's parts stand, from the top of the document, in the order a reader goes down it. */
async function order(t, app, dict) {
  const where = await app.page.evaluate(({ root, heading }) => {
    const g = document.querySelector(root), top = (n) => (n && n.getClientRects().length ? Math.round(n.getBoundingClientRect().top) : null);
    const first = (sel) => top([...g.querySelectorAll(sel)].filter((n) => n.getClientRects().length).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0]);
    return [
      ['the name', first('[data-k="sx:name"]')], ['the glance', first('.bsat-summary')], ['the failures and warnings', first('.bd-say-fail, .bd-say-warn')],
      ['the first number box', first('input[data-path]:not([data-path="name"])')], ['the figures', first('.bsat-figures')],
      ['the notes', top([...g.querySelectorAll('h2, h3, h4, summary')].find((n) => n.textContent.trim() === heading))],
      ['Send to Orbit', first('[data-k="sx:toOrbit"]')], ['Fly it', first('[data-k="sx:fly"]')], ['the saved designs', first('[data-k="store:save"]')],
    ];
  }, { root: EXPLORE, heading: dict['build.sat.estimates'] });
  t.log(`on a phone: ${where.map(([what, y]) => `${what} ${y}`).join(', ')}`);
  for (const [what, y] of where) t.check(y !== null, `on a phone ${what} is not on the page`);
  for (let i = 1; i < where.length; i++) t.check(where[i][1] > where[i - 1][1], `on a phone ${where[i][0]} (${where[i][1]} px) comes before ${where[i - 1][0]} (${where[i - 1][1]} px)`);
}

/** Under "What is an estimate": the estimated inputs first; then the method's notes, under a heading of their own. */
async function notes(t, app, dict, lang) {
  const { page } = app;
  const read = () => page.evaluate(({ root, heading }) => {
    const g = document.querySelector(root), squash = window.__sat.squash;
    const heads = [...g.querySelectorAll('h2, h3, h4')].filter((n) => n.getClientRects().length);
    const i = heads.findIndex((n) => squash(n.textContent) === heading);
    if (i < 0) return null;
    const between = (a, b, sel) => [...g.querySelectorAll(sel)].filter((n) => n.getClientRects().length && (a.compareDocumentPosition(n) & 4) && (!b || (b.compareDocumentPosition(n) & 2)));
    const words = (a, b) => window.__sat.texts(g).filter((x) => (a.compareDocumentPosition(x.node) & 4) && !a.contains(x.node) && (!b || (b.compareDocumentPosition(x.node) & 2)));
    const own = words(heads[i], heads[i + 1]), top = Math.min(...own.map((x) => x.node.parentElement.closest('p, li, summary, button, div')?.getBoundingClientRect().top ?? 0));
    return {
      first: squash(own.filter((x) => Math.abs((x.node.parentElement.closest('p, li, summary, button, div')?.getBoundingClientRect().top ?? 0) - top) < 2).map((x) => x.text).join(' ')),
      next: heads[i + 1] ? squash(heads[i + 1].textContent) : null,
      openers: heads[i + 1] ? between(heads[i + 1], heads[i + 2], 'summary, button[aria-expanded]').map((n) => ({
        text: squash(n.innerText), height: Math.round(n.getBoundingClientRect().height), line: parseFloat(getComputedStyle(n).lineHeight) || parseFloat(getComputedStyle(n).fontSize) * 1.6,
        open: n.tagName === 'SUMMARY' ? n.parentElement.open : n.getAttribute('aria-expanded') === 'true',
      })) : [],
    };
  }, { root: EXPLORE, heading: dict['build.sat.estimates'] });
  const got = await read();
  if (!t.check(got, `${lang}: no heading "${dict['build.sat.estimates']}"`)) return;
  const named = await page.evaluate((paths) => paths.map((p) => window.__sat.labelOf(document.querySelector(`.bsat-grid:not([hidden]) [data-path="${p}"]`))),
    ['bus.dryMass', 'power.arrayArea', 'power.batteryWh', 'power.busW', 'power.payloadW']);
  const missing = named.filter((label) => !got.first.toLowerCase().includes(label.toLowerCase()));
  t.check(missing.length === 0, `${lang}: the first line under "${dict['build.sat.estimates']}" does not name Thaicom 8's estimated ${missing.join(', ')}: "${got.first.slice(0, 160)}"`);
  if (!t.check(got.openers.length >= 4, `${lang}: the method's notes are not lines that open under a heading of their own (${got.openers.length} under "${got.next}")`)) return;
  t.check(got.openers.every((o) => !o.open), `${lang}: a method's note is open to begin with`);
  const tall = got.openers.filter((o) => o.height > Math.max(2.6 * o.line, 48));
  t.check(tall.length === 0, `${lang}: a closed note is more than a line: ${tall.map((o) => `${o.height} px "${o.text.slice(0, 50)}"`).join(' | ')}`);
  const array = got.openers.find((o) => (lang === 'th' ? /หนึ่งในสาม/ : /\ba third\b/i).test(o.text));
  if (!t.check(array, `${lang}: no note begins with what the array's trials gave: ${got.openers.map((o) => o.text.slice(0, 50)).join(' | ')}`)) return;
  // it opens in place, and holds the counts
  await page.evaluate(() => window.__sat.remember());
  const opener = page.locator(`${EXPLORE} summary:visible, ${EXPLORE} button[aria-expanded]:visible`).filter({ hasText: lang === 'th' ? 'หนึ่งในสาม' : /a third/i }).first();
  await opener.focus();
  await page.keyboard.press('Enter');
  const came = await t.until(() => page.evaluate(() => { const s = window.__sat.since(); return s.text.length > 80 ? s.text : null; }), { timeoutMs: 5000 });
  t.check(came && /19/.test(came) && /11/.test(came), `${lang}: the array's note does not open to its counts: "${(came || '').slice(0, 160)}"`);
}

/** A number out of its range: said with the range, in the sentence and under its box, which says it is wrong. */
async function refusal(t, app, path, typed, range, lang) {
  const { page } = app, box = page.locator(`${EXPLORE} input[data-path="${path}"]`), was = await box.inputValue();
  const digits = (s) => s.replace(/(\d)[\s\u00a0\u202f,.](?=\d{3}\b)/g, '$1');
  await box.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.__sat.remember());
  await box.fill(String(typed));
  const said = await t.until(() => page.evaluate((root) => [...document.querySelectorAll(`${root} .bd-say-fail`)].map((n) => window.__sat.squash(n.innerText)).join(' ') || null, EXPLORE), { timeoutMs: 8000 });
  const holds = (s) => range.every((n) => new RegExp(`(^|[^\\d])${n}([^\\d]|$)`).test(digits(s ?? '')));
  t.check(holds(said), `${lang}: ${typed} in ${path} is refused without what it may be (${range.join(' to ')}): "${said}"`);
  t.check(await box.getAttribute('aria-invalid') === 'true', `${lang}: the box of ${path} does not say its number is refused (aria-invalid ${await box.getAttribute('aria-invalid')})`);
  const under = await page.evaluate((p) => {
    const b = window.__sat.box(p);
    return window.__sat.texts().filter((x) => x.top >= b.bottom - 2 && x.top < b.bottom + 60 && x.node.parentElement.getBoundingClientRect().left < b.right && x.node.parentElement.getBoundingClientRect().right > b.left).map((x) => x.text).join(' ');
  }, path);
  t.check(holds(under), `${lang}: under the box of ${path} it does not say what it may be: "${under.slice(0, 120)}"`);
  await box.fill(was);
  t.check(await t.until(async () => (await box.getAttribute('aria-invalid')) !== 'true' && !(await page.$(`${EXPLORE} .bsat-glance.stale`)), { timeoutMs: 10_000 }), `${lang}: the box of ${path} stays marked after its number is put back`);
}

/** The question over unsaved changes: beside what asked it, and Cancel or Escape puts keyboard and page back. */
async function question(t, app, key, ask, where) {
  const { page } = app;
  const place = () => page.evaluate((k) => {
    // the question is its words with its buttons: the least that holds "Save it, then open" and the alert
    let q = [...document.querySelectorAll('[data-k="new:save"]')].find((n) => n.getClientRects().length);
    while (q && !q.matches('[role="alertdialog"]') && !q.querySelector('[role="alert"]')) q = q.parentElement;
    const c = document.querySelector(k), r = (n) => { const b = n.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
    return { question: q ? r(q) : null, control: r(c), view: innerHeight, focus: document.activeElement?.dataset?.k ?? null };
  }, at(key));
  for (const how of ['Cancel', 'Escape']) {
    await page.locator(at(key)).scrollIntoViewIfNeeded();
    const before = await place();
    await ask();
    const came = await t.until(async () => { const p = await place(); return p.question ? p : null; }, { timeoutMs: 6000 });
    if (!t.check(came, `${where}: ${key} over unsaved changes asked nothing`)) return;
    await page.waitForTimeout(300); // a scroll to the question, if there is one, is over
    const p = await place();
    const gap = Math.max(p.question.top - p.control.bottom, p.control.top - p.question.bottom);
    t.check(gap < 240, `${where}: the question stands ${gap} px from ${key}`);
    t.check(p.question.top >= 0 && p.question.bottom <= p.view && p.control.bottom > 0 && p.control.top < p.view, `${where}: the question and ${key} are not on screen together: ${JSON.stringify(p)}`);
    if (how === 'Cancel') await page.click(at('new:cancel'));
    else { await page.locator(at('new:save')).focus(); await page.keyboard.press('Escape'); }
    await page.waitForTimeout(300);
    const after = await place();
    t.check(!after.question, `${where}: ${how} did not close the question`);
    t.check(after.focus === key, `${where}: after ${how} the keyboard is on ${after.focus}, not back on ${key}`);
    t.check(Math.abs(after.control.top - before.control.top) < 200 && after.control.top >= 0 && after.control.bottom <= after.view,
      `${where}: after ${how} the page does not stand where ${key} was used (${before.control.top} px, now ${after.control.top})`);
  }
}

export default async function satelliteAnswers(t) {
  const en = dictionary('en'), th = dictionary('th');
  const app = await t.open({ hash: '#/build/explore', viewport: { width: 1440, height: 900 } });
  const { page } = app;
  if (!await toLevel(t, app, 'explore')) return;
  await satTools(app, 'en');

  // Fly it, on each of the seven before a rocket is picked: never red, and Falcon 9 where it was one
  const fly = () => page.evaluate((root) => {
    const box = document.querySelector(`${root} .bsat-fly`), menu = box.querySelector('[data-k="sx:flyVehicle"]');
    return {
      vehicle: menu.value, option: menu.selectedOptions[0].textContent, notes: [...box.querySelectorAll('p.bx-note')].filter((n) => n.getClientRects().length).map((n) => window.__sat.squash(n.innerText)), text: window.__sat.squash([...[...box.querySelectorAll('p')].filter((n) => n.getClientRects().length).map((n) => n.innerText), menu.selectedOptions[0].textContent].join(' ')),
      cannot: ['choose', 'fail'].includes(box.querySelector('.bsat-fly-verdict')?.dataset.verdict), fail: !!box.querySelector('.status-note.fail, .bsat-fly-verdict[data-verdict="fail"]'), verdict: !!box.querySelector('.bsat-fly-verdict'),
      others: box.querySelectorAll('[data-k^="sx:flyOn:"]').length, stale: !!box.querySelector('.stale'),
    };
  }, EXPLORE);
  const real = /\b(really|real|actual|actually|flew|flown|launched (it|this|by|on))\b/i;
  /** The note on a real rocket that the app does not have: which sentence it is, and the rocket it names. */
  const standIn = (said) => {
    for (const key of ['none', 'cannot', 'successor', 'mayMiss']) for (const note of said.notes) {
      const f = filled(en[`build.sat.fly.real.${key}`] ?? '', note);
      if (f) return { key, note, ...f };
    }
    return null;
  };
  for (const id of FLOWN) {
    if (!await pick(t, app, id)) return;
    const said = await t.until(async () => { const f = await fly(); return !f.stale && (f.others > 0 || (f.verdict && !f.fail)) ? f : null; }, { timeoutMs: 60_000 }) || await fly();
    t.check(!said.fail, `${id}: Fly it opens on a red verdict for ${said.vehicle}, which the student did not pick`);
    if (id === 'thaicom8' || id === 'rtaf-napa2') {
      t.check(said.vehicle === 'falcon9', `${id}: Fly it begins with ${said.vehicle}, and it flew on Falcon 9`);
      t.check(real.test(said.text), `${id}: Fly it does not say that Falcon 9 is the rocket that launched it: "${said.text.slice(0, 200)}"`);
    }
    // Vega, Atlas V 541 and Delta II are not in the app. Vega-C succeeds Vega and brings both there; Atlas V 551 is another, which misses with
    // GOES-16; and the Launch section's own Soyuz-2.1a cannot fly GOES-16 and may miss with SMAP
    if (['gistda-theos2', 'goes16', 'smap'].includes(id)) t.check(!real.test(said.option), `${id}: Fly it calls ${said.vehicle} the rocket that launched it: "${said.option}"`);
    if (['gistda-theos2', 'sentinel2', 'smap', 'goes16'].includes(id)) {
      const note = standIn(said), chosen = filled(en['build.sat.fly.current'], said.option)?.name ?? said.option.replace(/\s*\([A-Z/]+\)$/, '');
      const says = { 'gistda-theos2': 'successor', sentinel2: 'successor', goes16: 'cannot', smap: 'mayMiss' }[id];
      if (!t.check(note, `${id}: Fly it does not say which rocket stands in for the real one: ${said.notes.slice(0, 2).join(' | ').slice(0, 300)}`)) continue;
      t.check(chosen.length > 3 && note.vehicle === chosen, `${id}: Fly it puts "${note.vehicle}" in the real rocket's place, and the menu shows "${chosen}"`);
      t.check(note.key === says, `${id}: the note on the real rocket is not the one for ${says}: "${note.note}"`);
      t.check(said.cannot === (says !== 'successor'), `${id}: the box ${said.cannot ? 'asks for another rocket than' : 'is content with'} ${chosen}, and the note on the real rocket says "${note.note}"`);
      if (says === 'successor') t.check(said.vehicle === 'vegac', `${id}: Fly it begins with ${said.vehicle}, not with Vega's successor`);
      if (id === 'goes16') {
        t.check(said.cannot, 'GOES-16 on Soyuz-2.1a is not told to choose another rocket: the note for that case is not tried here');
        // the student chooses one that can: the note no longer asks for it
        await page.locator(`${EXPLORE} [data-k^="sx:flyOn:"]`).first().click();
        const after = await t.until(async () => { const f = await fly(); return !f.stale && f.verdict && !f.cannot ? f : null; }, { timeoutMs: 15_000 });
        t.check(after && standIn(after)?.key !== 'cannot', `GOES-16 on ${after?.option}, which can fly it: the note still says "${after ? standIn(after)?.note : ''}"`);
        // one that cannot, of the student's own choice: the red verdict is on that one, and the note does not say that the app's stands in its place now
        await page.selectOption(at('sx:flyVehicle'), 'electron');
        const own = await t.until(async () => { const f = await fly(); return !f.stale && f.fail ? f : null; }, { timeoutMs: 15_000 });
        t.check(own && standIn(own)?.key === 'none', `GOES-16 on an Electron the student picked: the note says "${own ? standIn(own)?.note : 'nothing red'}"`);
      }
    }
  }
  // a rocket the student picks gets its own verdict, red when it cannot
  if (!await pick(t, app, 'rtaf-napa2')) return;
  await page.selectOption(at('sx:flyVehicle'), 'soyuz21a');
  t.check(await t.until(async () => (await fly()).fail, { timeoutMs: 15_000 }), 'NAPA-2 on a Soyuz-2.1a the student picked is not told to be unflyable');

  // the glance: the sign of the sentence, on the figure it is about and no other
  if (!await pick(t, app, 'thaicom8')) return;
  const signs = (keys) => page.evaluate((labels) => labels.map((l) => window.__sat.row(l)), keys.map((k) => en[`build.sat.gl.${k}`]));
  let [power, mass] = await signs(['power', 'mass']);
  t.check(!/[✕!]/.test(`${power} ${mass}`), `Thaicom 8's sound figures carry a sign: ${power} | ${mass}`);
  await set(page, 'sx:power.payloadW', 6500);
  await settled(t, page);
  t.check(await page.locator(`${EXPLORE} .bd-say-fail`).count() > 0, 'a load of 6,500 W on Thaicom 8 brings no failure');
  [power, mass] = await signs(['power', 'mass']);
  t.check(/✕/.test(power ?? ''), `the failing power margin does not carry its sentence's ✕: "${power}"`);
  t.check(!/[✕!]/.test(mass ?? ''), `the mass carries a sign and nothing is wrong with it: "${mass}"`);
  await app.shot('glance-fail');
  if (!await pickAnyway(t, app, 'gistda-theos2')) return;
  const warned = await page.evaluate((root) => ({ fail: document.querySelectorAll(`${root} .bd-say-fail`).length, warn: document.querySelectorAll(`${root} .bd-say-warn`).length }), EXPLORE);
  const [dv] = await signs(['dv']);
  t.check(warned.warn > 0, `THEOS-2 has no warning: ${JSON.stringify(warned)}`);
  t.check((warned.fail ? /[✕!]/ : /!/).test(dv ?? ''), `THEOS-2's Δv margin, short of its re-entry, does not carry its sentence's sign: "${dv}"`);

  // refused numbers
  if (!await pick(t, app, 'thaicom8')) return;
  await refusal(t, app, 'power.payloadW', 9999999, ['0', '50000'], 'en');
  await refusal(t, app, 'power.arrayArea', -5, ['0', '500'], 'en');

  // the notes
  await notes(t, app, en, 'en');
  await app.shot('notes-en');

  // no name: Save is grey, and says why
  await page.evaluate(() => window.__sat.remember());
  await page.fill(at('sx:name'), '');
  t.check(await t.until(() => page.locator(at('store:save')).isDisabled(), { timeoutMs: 5000 }), 'Save is offered for a design with no name');
  const why = await t.until(() => page.evaluate(() => window.__sat.since().text || null), { timeoutMs: 3000 });
  t.check(/\bname\b/i.test(why || ''), `a design with no name does not say why Save is grey: "${why || ''}"`);
  await page.fill(at('sx:name'), 'Thaicom 8, mine');
  t.check(await t.until(async () => !(await page.locator(at('store:save')).isDisabled()), { timeoutMs: 5000 }), 'Save stays grey after the name is typed');

  // the question, beside the menu and beside "Start again"
  await set(page, 'sx:power.arrayArea', 31);
  await question(t, app, 'sx:template', () => page.selectOption(at('sx:template'), 'smap'), 'at 1440 px');
  await question(t, app, 'sx:again', () => page.click(at('sx:again')), 'at 1440 px');
  t.check(await page.inputValue(at('sx:power.arrayArea')) === '31' && await page.inputValue(at('sx:template')) === 'thaicom8', 'Cancel lost the design');
  app.checkErrors();
  await app.context.close();

  // the same on a Thai phone
  const phone = await t.open({ hash: '#/build/explore', lang: 'th', viewport: { width: 390, height: 844 }, touch: true });
  if (!await toLevel(t, phone, 'explore')) return;
  await satTools(phone, 'th');
  if (!await pick(t, phone, 'gistda-theos2')) return;
  await order(t, phone, th);
  t.check(await phone.page.evaluate(() => document.scrollingElement.scrollWidth <= document.documentElement.clientWidth), 'the designer scrolls sideways on a phone');
  if (!await pick(t, phone, 'thaicom8')) return;
  await notes(t, phone, th, 'th');
  await phone.shot('phone-th');
  await refusal(t, phone, 'orbit.perigee', 50, ['100', '400000'], 'th');
  await set(phone.page, 'sx:power.arrayArea', 31);
  await question(t, phone, 'sx:template', () => phone.page.selectOption(at('sx:template'), 'smap'), 'on a phone');
  phone.checkErrors();
  await phone.context.close();
  await turn(t, en);
}

/**
 * A turn of the plane, flown ahead (S20-P5 plan §7.4): the rockets on which GOES-16 misses stand after those on which it
 * arrives, and one of them says by how much, in the Launch section in the same words and at once. Those whose fairing is
 * smaller than the satellite stand last, whatever it does on them (§7.5), and the note under the menu says so of each.
 */
async function turn(t, en) {
  const app = await t.open({ hash: '#/build/explore', viewport: { width: 1440, height: 900 } }), { page } = app;
  if (!await toLevel(t, app, 'explore') || !await pick(t, app, 'goes16')) return;
  const line = en['build.sat.fly.alts.tooSmall'];
  // each button with the line over its row
  const listed = () => page.$$eval(`${EXPLORE} [data-k^="sx:flyOn:"]`, (all) => all.map((b) => ({ id: b.dataset.k.split(':').pop(), ahead: b.dataset.ahead, line: b.parentElement.previousElementSibling?.textContent.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim() })));
  const TOO_SMALL = ['protonm', 'angaraa5', 'longmarch3be'], ids = (l) => l.map((r) => r.id).join(', ');
  const small = (l, when) => t.check(ids(l.slice(-3)) === TOO_SMALL.join(', ') && l.every((r, i) => (r.line === line) === (i >= l.length - 3)), `GOES-16, ${when}: the rockets too small for it do not stand last under their own line: ${l.map((r) => `${r.id} "${r.line?.slice(0, 40)}"`).join(', ')}`);
  const atFirst = await t.until(async () => { const l = await listed(); return l.length ? l : null; }, { timeoutMs: 60_000 }) || [];
  small(atFirst, 'as the list is first drawn');
  const all = await t.until(async () => { const l = await listed(); return l.length && l.every((r) => r.ahead !== 'open') ? l : null; }, { timeoutMs: 180_000 }) || await listed();
  small(all, 'once all its missions are flown');
  const large = all.slice(0, -3), order = large.map((r) => r.ahead), last = order.lastIndexOf('arrives'), first = order.indexOf('misses');
  t.check(last >= 0 && first > last && order.every((a) => a === 'arrives' || a === 'misses'), `GOES-16: of the rockets large enough those that arrive do not stand before those that miss: ${all.map((r) => `${r.id} ${r.ahead}`).join(', ')}`);
  // what the page says of the fairing of the first, and of one that stands last
  for (const [id, fits] of [[all[0].id, false], [TOO_SMALL[0], true]]) {
    await page.click(`${EXPLORE} [data-k="sx:flyOn:${id}"]`);
    const fit = await t.until(async () => ((await page.inputValue(at('sx:flyVehicle'))) === id ? page.getAttribute(`${EXPLORE} .bsat-fly [data-fairing-fit]`, 'data-fairing-fit') : null), { timeoutMs: 15_000 });
    t.check(fit && (fit === 'tooBig') === fits, `GOES-16 on ${id}: the note on the fairing says "${fit}"`);
    // no list stands under a rocket that can fly it: back to the one that the page began with
    await page.selectOption(at('sx:flyVehicle'), 'soyuz21a');
    await t.until(async () => (await listed()).length > 0, { timeoutMs: 60_000 });
  }
  if (!t.check(all.some((r) => r.id === 'atlasv551' && r.ahead === 'misses'), 'GOES-16 is not said to miss on Atlas V 551')) return;
  await page.click(`${EXPLORE} [data-k="sx:flyOn:atlasv551"]`);
  const words = (s) => (s ?? '').replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
  const said = words(await t.until(() => page.$eval(`${EXPLORE} .bsat-fly-verdict[data-ahead="misses"] .status-text`, (e) => e.textContent).catch(() => null), { timeoutMs: 30_000 }));
  const by = filled(en['setup.verdict.aheadMisses'], said.slice(said.indexOf(en['setup.verdict.aheadFlight'])));
  t.check(by && by.low === '35,786' && Number(by.inc) > 1, `GOES-16 on Atlas V 551 does not say by how much it misses: "${said}"`);
  await page.click(`${EXPLORE} [data-k="sx:fly"]`);
  const panel = words(await t.until(() => page.$eval('#mission-note .status-text', (e) => e.textContent).catch(() => null), { timeoutMs: 30_000 }));
  t.check(panel === said, `the Launch section says "${panel}" of the mission of which Fly it said "${said}"`);
  app.checkErrors();
  await app.context.close();
}

/** Another satellite over a changed design: the question answered "without saving". */
async function pickAnyway(t, app, id) {
  await app.page.selectOption(at('sx:template'), id);
  await app.page.locator(at('new:open')).click({ timeout: 8000 }).catch(() => {});
  return t.check(await t.until(async () => (await app.page.inputValue(at('sx:template'))) === id && !(await app.page.$(`${EXPLORE} .bsat-glance.stale`)), { timeoutMs: 20_000 }), `${id} did not come over the changed design`);
}
