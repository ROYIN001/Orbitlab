/**
 * Where a satellite's numbers come from, asked of the page (S20 Phase 5, the
 * owner's "go on mending" of 31 December 2026, rulings U2 and U3). Until then
 * every box had the same grey word beside it, thirty-odd of them on Thaicom 8,
 * and the reason was in a title that neither a finger nor a keyboard reaches.
 *
 * - AT THE HEAD OF A GROUP of boxes one line counts them, "ค่าประมาณ N จาก M ค่า ·
 *   มาจากไหน": the count is the marks' own, on Explore and on every tab of the
 *   bench, and changes when the student types a number. It is a button that
 *   opens the list of the group's estimates in place, and closes it.
 * - ON EACH FIGURE a small mark, ≈ or a tick: a real button of 24 px at least,
 *   outside the label (which puts the cursor in the box), called by the full
 *   words. A mouse, a finger and the keyboard open the reason under the box and
 *   close it, and the keyboard stays on the mark.
 * - THE REASON speaks the reader's language first (the kinds' own sentences),
 *   then the source in English with its addresses as links in a new tab, and
 *   never names a file of this repository.
 * - THE REASON IS THE FIGURE'S OWN: the sentence of the kind recorded for that
 *   satellite and that box (tests/fixtures/satellites/estimate-kinds.json), and
 *   no other kind's, under the box and in its group's list, on Explore and on
 *   every tab of the bench, for all seven satellites. A reader swapped two
 *   sentences and gave Galileo false kinds, and this journey, which took any
 *   kind's sentence for right, stayed green.
 * - AN INCLINATION THAT FOLLOWS THE HEIGHT is not the student's: after a new
 *   height it has ↦, and the reason says that the page worked it out from there.
 * - THE TABLES of results use the same grey mark; orange is for warnings.
 *
 * In Thai, the language it was found in; the words also in English and Russian.
 */
import { readFileSync } from 'node:fs';
import { keyOn, press } from '../harness.mjs';
import { BENCH, EXPLORE, FLOWN, MARK, dictionary, pick, satTools, toLevel } from '../satellite-page.mjs';

export const timeoutMs = 300_000;

const TABS = ['power', 'propulsion', 'attitude', 'radio', 'camera', 'lifetime'];
/** What each box of each satellite is, by satellite and path: sourced, or the kind of its estimate. */
const WHY = JSON.parse(readFileSync(new URL('../../fixtures/satellites/estimate-kinds.json', import.meta.url), 'utf8')).kinds;
const mark = (app) => app.page.locator('[data-test-mark]');
const marks = (app) => app.page.evaluate(() => window.__sat.marks());
const some = (list) => `${list.slice(0, 4).join(', ')}${list.length > 4 ? ` and ${list.length - 4} more` : ''}`;

/** The kinds whose sentence stands in a text; where one kind's sentence is part of another's, the longer one alone. */
function kindsIn(text, dict) {
  const squash = (x) => x.replace(/\s+/g, ' ').trim();
  let rest = squash(text);
  const said = Object.entries(dict).filter(([k]) => k.startsWith('sat.why.')).map(([k, v]) => [k.slice('sat.why.'.length), squash(v)]).sort((a, b) => b[1].length - a[1].length);
  return said.filter(([, v]) => { const there = rest.includes(v); rest = rest.split(v).join('|'); return there; }).map(([kind]) => kind);
}

/** The lists behind the groups' lines: each estimate stands under the sentence of its own kind, and what is sourced under none. The paths they name. */
async function listsAreTrue(t, app, id, dict, where) {
  const read = await app.page.evaluate(() => {
    const { squash } = window.__sat, bare = (x) => squash(x).replace(/\s/g, ''), out = [];
    for (const { group } of window.__sat.lines()) {
      if (!window.__sat.tagLine(group)) { out.push({ group, items: [] }); continue; }
      const line = document.querySelector('[data-test-mark]');
      line.click();
      const list = document.getElementById(line.getAttribute('aria-controls'));
      out.push({ group, items: [...(list?.querySelectorAll('li') ?? [])].map((li) => ({ names: [...li.querySelectorAll('strong')].map((n) => bare(n.textContent)).join(','), text: squash(li.textContent) })) });
      line.click();
    }
    document.querySelectorAll('[data-test-mark]').forEach((n) => n.removeAttribute('data-test-mark'));
    return { lists: out, marks: window.__sat.marks().map((m) => ({ path: m.path, group: m.group, kind: m.kind, name: bare(m.label), label: m.label })) };
  });
  const wrong = [], found = [];
  for (const m of read.marks) {
    const kind = WHY[id][m.path];
    if (!kind) { wrong.push(`${m.path} is not in the record`); continue; }
    if ((kind === 'sourced') !== (m.kind === 'sourced')) wrong.push(`${m.path} is marked ${m.kind} and recorded ${kind}`);
    const items = read.lists.find((l) => l.group === m.group)?.items ?? [];
    const own = items.filter((i) => i.names.split(',').includes(m.name)), at = own.length ? own : items.filter((i) => i.names.includes(m.name));
    if (!at.length) { wrong.push(`${m.path} ("${m.label}") is in no list`); continue; }
    found.push(m.path);
    const said = at.map((i) => kindsIn(i.text, dict).join('+') || 'sourced');
    if (!said.includes(kind)) wrong.push(`${m.path} is said to be ${said.join(' and ')}, and is ${kind}`);
  }
  t.check(wrong.length === 0, `${where}: reasons that are not the figure's own: ${some(wrong)}`);
  return found;
}

/** Every mark on screen, as it stands before anybody presses it. */
async function marksStand(t, app, lang, where) {
  const all = await marks(app);
  const wrong = (test) => all.filter(test).map((m) => m.path);
  const without = wrong((m) => !m.found);
  if (!t.check(without.length === 0, `${where}: figures whose mark is no button: ${some(without)} (${without.length} of ${all.length})`)) return false;
  const say = MARK[lang];
  t.check(wrong((m) => m.inLabel).length === 0, `${where}: marks inside a label, where a press goes to the box: ${some(wrong((m) => m.inLabel))}`);
  t.check(wrong((m) => m.width < 23.5 || m.height < 23.5).length === 0,
    `${where}: marks smaller than 24 px: ${some(all.filter((m) => m.width < 23.5 || m.height < 23.5).map((m) => `${m.path} ${m.width.toFixed(0)}×${m.height.toFixed(0)}`))}`);
  t.check(wrong((m) => !m.tab).length === 0, `${where}: marks the keyboard does not reach: ${some(wrong((m) => !m.tab))}`);
  // small, and not by colour: the sign of its kind, the words in its name
  t.check(wrong((m) => m.kind === 'estimate' && !/≈/.test(m.sign)).length === 0, `${where}: estimates without ≈: ${some(all.filter((m) => m.kind === 'estimate' && !/≈/.test(m.sign)).map((m) => `${m.path} "${m.sign}"`))}`);
  t.check(wrong((m) => m.kind === 'sourced' && !/[✓✔]|<svg>/.test(m.sign)).length === 0, `${where}: sourced figures without a tick: ${some(all.filter((m) => m.kind === 'sourced' && !/[✓✔]|<svg>/.test(m.sign)).map((m) => `${m.path} "${m.sign}"`))}`);
  t.check(all.every((m) => !m.sign.includes(say.estimate) && !m.sign.includes(say.sourced)), `${where}: a mark still spells its word out on every figure`);
  return true;
}

/** Each group's line and whether it counts what is there. `how` remembers whether the menus are counted, which must be the same everywhere. */
async function countsAreTrue(t, app, where, how) {
  const all = await marks(app);
  for (const g of await app.page.evaluate(() => window.__sat.lines())) {
    const here = all.filter((m) => m.group === g.group), numbers = here.filter((m) => m.number);
    if (!t.check(g.lines.length > 0, `${where}: a group of ${here.length} figures has no line that counts its estimates`)) return false;
    const line = g.lines[0], n = (list) => [list.filter((m) => m.kind === 'estimate').length, list.length].join('/');
    const ways = { menus: n(here), numbers: n(numbers) }, said = line.counts.join('/');
    const fits = Object.keys(ways).filter((k) => ways[k] === said && (!how.way || how.way === k));
    t.check(fits.length > 0, `${where}: the line says "${line.text}", and the marks under it are ${ways.menus} with the menus, ${ways.numbers} without${how.way ? ` (elsewhere it counts ${how.way})` : ''}`);
    if (fits.length === 1) how.way = fits[0];
    t.check(line.expanded === 'false', `${where}: the line does not say that it is closed (aria-expanded ${line.expanded})`);
    t.check(line.top < g.first, `${where}: the line is not at the head of its boxes`);
  }
  return true;
}

/** Press a figure's mark and read what came up. */
async function opened(t, app, path, how) {
  const { page } = app;
  if (!t.check(await page.evaluate((p) => { window.__sat.remember(); return window.__sat.tag(p); }, path), `${path} has no mark to press`)) return null;
  await mark(app).scrollIntoViewIfNeeded();
  if (how === 'keyboard') { if (!await keyOn(t, app, mark(app), 'Enter', `the mark of ${path}`)) return null; }
  else if (!await press(t, app, mark(app), how, `the mark of ${path}`)) return null;
  const got = await t.until(() => page.evaluate((p) => {
    const m = window.__sat.marks().find((x) => x.path === p), s = window.__sat.since();
    return m?.expanded === 'true' && s.text.length > 10 ? { ...s, box: window.__sat.box(p) } : null;
  }, path), { timeoutMs: 5000 });
  t.check(got, `a ${how} press on the mark of ${path} opened no reason`);
  return got;
}
async function closed(t, app, path, how) {
  const { page } = app;
  await page.evaluate((p) => window.__sat.tag(p), path);
  if (how === 'keyboard') await page.keyboard.press('Enter');
  else await press(t, app, mark(app), how, `the open mark of ${path}`);
  const left = () => page.evaluate((p) => ({ expanded: window.__sat.marks().find((x) => x.path === p)?.expanded, text: window.__sat.since().text }), path);
  if (!await t.until(async () => { const l = await left(); return l.expanded === 'false' && l.text.length < 10; }, { timeoutMs: 5000 })) {
    const l = await left();
    t.fail(`a second ${how} press did not put the reason of ${path} away (aria-expanded ${l.expanded}, still there: "${l.text.slice(0, 120)}")`);
  }
}

/** The reason's words: the reader's language first, the sentence of this figure's own kind and no other, then the evidence. */
function reasonSpeaks(t, got, id, path, lang, dict, { source = true } = {}) {
  const at = `the reason of ${id}'s ${path} in ${lang}`, kind = WHY[id][path];
  t.check(got.top >= got.box.bottom - 2, `${at} does not stand under its box (${got.top?.toFixed(0)} px, the box ends at ${got.box.bottom.toFixed(0)})`);
  const kinds = kindsIn(got.text, dict), said = dict[`sat.why.${kind}`]?.replace(/\s+/g, ' ').trim();
  if (!t.check(kinds.length === 1 && kinds[0] === kind, `${at} is that of ${kinds.join(' and ') || 'no kind'}, and the figure is ${kind}: "${got.text.slice(0, 160)}"`)) return;
  t.check(got.text.includes(MARK[lang].estimate) || got.text.includes(MARK[lang].sourced), `${at} does not say the mark's word`);
  if (source) {
    const english = got.text.search(/https?:|[A-Z][a-z]+(?: [A-Za-z]+){2}/);
    t.check(lang === 'en' || english < 0 || got.text.indexOf(said) < english, `${at} begins with its English source: "${got.text.slice(0, 120)}"`);
    t.check(got.links.length > 0 && got.links.every((a) => a.target === '_blank' && /^https?:/.test(a.href)), `${at}: its addresses are not links that open in a new tab: ${JSON.stringify(got.links).slice(0, 200)}`);
    t.check(got.bare.length === 0, `${at}: an address that is no link: ${got.bare[0]}`);
  }
  t.check(!/\b(src|tests|scripts)\/|\.ts\b|arrayLossPerYear|inherentDegradation/.test(got.text.replace(/https?:\S+/g, '')), `${at} names a file of this repository: "${got.text.slice(0, 200)}"`);
}

export default async function satelliteMarks(t) {
  const app = await t.open({ hash: '#/build/explore', lang: 'th', viewport: { width: 1440, height: 900 } });
  const { page } = app, th = dictionary('th');
  if (!await toLevel(t, app, 'explore')) return;
  await satTools(app, 'th');

  // Explore, on Thaicom 8, whose numbers are mostly estimates
  if (!await pick(t, app, 'thaicom8')) return;
  await app.shot('explore-thaicom8-th');
  const how = {};
  if (!await marksStand(t, app, 'th', 'Explore, Thaicom 8')) return;
  if (!await countsAreTrue(t, app, 'Explore, Thaicom 8', how)) return;

  // the notes' first line names the boxes that are estimates: a menu by what it chooses, not by a word that reads as a box named before it
  const named = await page.evaluate((at) => window.__sat.squash(document.querySelector(`${at} .bsat-guessed`)?.textContent), EXPLORE);
  const names = named.slice(named.indexOf(':') + 1).split(',').map((x) => x.replace(/\.$/, '').trim()).filter(Boolean);
  const twice = names.filter((n, k) => names.some((m, j) => j !== k && m.includes(n)));
  t.check(names.length > 3 && twice.length === 0, `the line of estimated inputs names something that is part of another name in it: ${some(twice)} in "${named.slice(0, 200)}"`);

  // by mouse and by keyboard: open, under the box, in Thai, and away again
  const dry = await opened(t, app, 'bus.dryMass', 'mouse');
  if (dry) { reasonSpeaks(t, dry, 'thaicom8', 'bus.dryMass', 'th', th); await app.shot('reason-th'); await closed(t, app, 'bus.dryMass', 'mouse'); }
  const load = await opened(t, app, 'power.payloadW', 'keyboard');
  if (load) {
    reasonSpeaks(t, load, 'thaicom8', 'power.payloadW', 'th', th);
    t.check(await page.evaluate(() => window.__sat.onMark()) === 'power.payloadW', 'the keyboard did not stay on the mark it opened');
    await closed(t, app, 'power.payloadW', 'keyboard');
    t.check(await page.evaluate(() => window.__sat.onMark()) === 'power.payloadW', 'the keyboard did not stay on the mark it closed');
  }
  // Tab reaches the mark from its box, one way or the other, in a step or two
  await page.locator(`${EXPLORE} [data-k="sx:bus.dryMass"]`).focus();
  let reached = false;
  for (const step of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) { await page.keyboard.press(step); reached ||= (await page.evaluate(() => window.__sat.onMark())) === 'bus.dryMass'; }
  t.check(reached, 'Tab does not reach the mark beside its box');
  // a sourced figure opens too, and gives its address
  const life = await opened(t, app, 'lifeYears', 'mouse');
  if (life) {
    t.check(life.text.includes(MARK.th.sourced) && life.links.length > 0, `a sourced figure's mark does not give its source: "${life.text.slice(0, 160)}"`);
    await closed(t, app, 'lifeYears', 'mouse');
  }
  // the label still puts the cursor in the box, and the mark does not
  await page.evaluate(() => window.__sat.tag('bus.dryMass'));
  await press(t, app, mark(app), 'mouse', 'the mark of the dry mass');
  t.check(await page.evaluate(() => document.activeElement?.dataset?.path) !== 'bus.dryMass', 'a press on the mark put the cursor in the box');
  await closed(t, app, 'bus.dryMass', 'mouse');

  // the group's line opens its list in place: every estimate of the group by name, with its kind's sentence
  const power = (await marks(app)).filter((m) => m.path.startsWith('power.'));
  await page.evaluate((g) => { window.__sat.remember(); window.__sat.tagLine(g); }, power[0].group);
  await press(t, app, mark(app), 'mouse', 'the power group\'s line');
  const list = await t.until(() => page.evaluate(() => { const s = window.__sat.since(); return s.text.length > 40 ? s : null; }), { timeoutMs: 5000 });
  if (t.check(list, 'the group\'s line opened no list')) {
    const missing = power.filter((m) => m.kind === 'estimate' && (m.number || how.way === 'menus') && !list.text.includes(m.label)).map((m) => m.label);
    t.check(missing.length === 0, `the list does not name every estimate of its group: ${some(missing)}`);
    t.check(list.bare.length === 0 && list.links.every((a) => a.target === '_blank'), `the list's addresses are not links in a new tab: ${list.bare[0] ?? ''}`);
    await app.shot('group-list-th');
    await page.evaluate((g) => window.__sat.tagLine(g), power[0].group);
    t.check(await mark(app).getAttribute('aria-expanded') === 'true', 'the open line does not say it is open');
    await press(t, app, mark(app), 'mouse', 'the power group\'s line, open');
    t.check(await t.until(() => page.evaluate(() => window.__sat.since().text.length < 40), { timeoutMs: 5000 }), 'the group\'s line did not close its list');
  }

  // a number the student types is theirs: the line counts one estimate fewer of as many
  const line = async (g) => (await page.evaluate(() => window.__sat.lines())).find((l) => l.group === g)?.lines[0]?.counts;
  const was = await line(power[0].group);
  await page.fill(`${EXPLORE} [data-k="sx:power.busW"]`, '900');
  await page.press(`${EXPLORE} [data-k="sx:power.busW"]`, 'Tab');
  t.check(await t.until(async () => { const now = await line(power[0].group); return was && now && now[0] === was[0] - 1 && now[1] === was[1]; }, { timeoutMs: 5000 }), `after a typed number the line went from ${was} to ${await line(power[0].group)}`);
  await countsAreTrue(t, app, 'Explore, Thaicom 8 changed', how);
  await page.fill(`${EXPLORE} [data-k="sx:power.busW"]`, '1000');
  await page.press(`${EXPLORE} [data-k="sx:power.busW"]`, 'Tab');

  // the other satellites count true as well, and every figure of the seven stands under its own reason
  const seen = {};
  for (const id of [...FLOWN.filter((x) => x !== 'thaicom8'), 'thaicom8']) {
    if (!await pick(t, app, id)) return;
    await countsAreTrue(t, app, `Explore, ${id}`, how);
    seen[id] = new Set(await listsAreTrue(t, app, id, th, `Explore, ${id}`));
  }

  // the bench, on every tab
  await pick(t, app, 'thaicom8');
  if (!await toLevel(t, app, 'engineer')) return;
  for (const tab of TABS) {
    await page.click(`#bsb-tab-${tab}`);
    await page.waitForTimeout(200);
    if (!(await marks(app)).length) continue; // Thaicom 8 has no camera
    if (!await marksStand(t, app, 'th', `the bench's ${tab} tab`)) break;
    if (!await countsAreTrue(t, app, `the bench's ${tab} tab`, how)) break;
    for (const path of await listsAreTrue(t, app, 'thaicom8', th, `the bench's ${tab} tab`)) seen.thaicom8.add(path);
  }
  // every estimate of the power tab opens a reason that speaks Thai
  await page.click('#bsb-tab-power');
  await page.waitForTimeout(200);
  for (const m of (await marks(app)).filter((x) => x.kind === 'estimate')) {
    const got = await opened(t, app, m.path, 'mouse');
    if (!got) break;
    reasonSpeaks(t, got, 'thaicom8', m.path, 'th', th, { source: false });
    await closed(t, app, m.path, 'mouse');
  }
  await app.shot('bench-power-th');

  // the tables: the same grey sign, and orange for warnings only
  for (const tab of ['power', 'propulsion', 'attitude', 'radio']) {
    await page.click(`#bsb-tab-${tab}`);
    await page.waitForTimeout(200);
    const table = await page.evaluate(({ word, at }) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--warn)';
      document.body.append(probe);
      const warn = getComputedStyle(probe).color;
      probe.remove();
      const rows = [...document.querySelectorAll(`${at} .bsat-dl .bsat-row`)];
      const tags = rows.flatMap((r) => [...r.querySelectorAll('*')]).filter((n) => !n.children.length && (n.textContent.includes('≈') || n.textContent.trim() === word));
      return { rows: rows.length, tags: tags.length, orange: tags.filter((n) => getComputedStyle(n).color === warn).map((n) => n.closest('.bsat-row').textContent.trim().slice(0, 60)),
        spelled: tags.filter((n) => !n.textContent.includes('≈')).map((n) => n.closest('.bsat-row').textContent.trim().slice(0, 60)) };
    }, { word: MARK.th.estimate, at: BENCH });
    t.check(table.rows > 0, `the ${tab} tab has no table`);
    t.check(table.orange.length === 0, `the ${tab} tab's table marks an estimate in the colour of a warning: ${some(table.orange)}`);
    t.check(table.spelled.length === 0, `the ${tab} tab's table does not use the figures' sign: ${some(table.spelled)}`);
  }
  // the bench has boxes that Explore has not (an engine's thrust, the wheels): its lists for the other six, tab by tab
  for (const id of FLOWN.filter((x) => x !== 'thaicom8')) {
    if (!await toLevel(t, app, 'explore') || !await pick(t, app, id) || !await toLevel(t, app, 'engineer')) return;
    for (const tab of TABS) {
      if (!await page.locator(`#bsb-tab-${tab}`).isEnabled()) continue;
      await page.click(`#bsb-tab-${tab}`);
      await page.waitForTimeout(150);
      if (!(await marks(app)).length) continue;
      for (const path of await listsAreTrue(t, app, id, th, `the bench's ${tab} tab, ${id}`)) seen[id].add(path);
    }
  }
  // and the two pages between them show every figure of the record
  for (const id of FLOWN) {
    const unread = Object.keys(WHY[id]).filter((path) => !seen[id].has(path));
    t.log(`${id}: ${seen[id].size} figures read in the lists, of ${Object.keys(WHY[id]).length} in the record`);
    t.check(unread.length === 0, `${id}: figures in the record that neither Explore nor the bench lists: ${some(unread)}`);
  }

  // a new height on an orbit that follows the Sun: the page works the inclination out again, and it is not the student's
  if (!await toLevel(t, app, 'explore') || !await pick(t, app, 'sentinel2')) return;
  const tilt = () => page.inputValue(`${EXPLORE} [data-path="orbit.inclination"]`), before = await tilt();
  for (const path of ['orbit.perigee', 'orbit.apogee']) {
    await page.fill(`${EXPLORE} [data-path="${path}"]`, '600');
    await page.press(`${EXPLORE} [data-path="${path}"]`, 'Tab');
  }
  if (t.check(await t.until(async () => (await tilt()) !== before, { timeoutMs: 5000 }), `a new height left the inclination of a sun-synchronous orbit at ${before}`)) {
    // the figures of the new orbit come a moment later, and would be read as part of the reason
    const glance = () => page.evaluate((at) => document.querySelector(`${at} .bsat-glance`)?.classList.contains('stale') ? null : window.__sat.squash(document.querySelector(at).innerText), EXPLORE);
    await t.until(async () => { const now = await glance(); await page.waitForTimeout(400); return now !== null && now === await glance(); }, { timeoutMs: 20_000 });
    const m = (await marks(app)).find((x) => x.path === 'orbit.inclination');
    if (t.check(m.found && m.sign.includes('↦'), `the inclination that the page worked out from the new height is marked "${m.sign || th['build.sat.origin.yours']}", not ↦`)) {
      const got = await opened(t, app, 'orbit.inclination', 'mouse');
      t.check(got && /ความสูง/.test(got.text), `the reason of that inclination does not speak of the height: "${got?.text.slice(0, 160)}"`);
      if (got) { await app.shot('inclination-from-height-th'); await closed(t, app, 'orbit.inclination', 'mouse'); }
    }
  }
  app.checkErrors();
  await app.context.close();

  // a phone, by touch, in Russian; the sentence and the words there too
  for (const [lang, viewport, touch] of [['ru', { width: 390, height: 844 }, true], ['en', { width: 1280, height: 800 }, false]]) {
    const other = await t.open({ hash: '#/build/explore', lang, viewport, touch });
    if (!await toLevel(t, other, 'explore')) return;
    await satTools(other, lang);
    if (!await pick(t, other, 'thaicom8')) return;
    if (await marksStand(t, other, lang, `Explore in ${lang}`)) {
      await countsAreTrue(t, other, `Explore in ${lang}`, how);
      const got = await opened(t, other, 'bus.dryMass', touch ? 'touch' : 'mouse');
      if (got) {
        reasonSpeaks(t, got, 'thaicom8', 'bus.dryMass', lang, dictionary(lang));
        await other.shot(`reason-${lang}`);
        await closed(t, other, 'bus.dryMass', touch ? 'touch' : 'mouse');
      }
    }
    other.checkErrors();
    await other.context.close();
  }
}
